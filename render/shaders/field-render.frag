#version 300 es
precision highp float;

in vec2 vTexCoord;
out vec4 fragColor;

uniform sampler2D uVelocityU;
uniform sampler2D uVelocityV;
uniform sampler2D uTemperature;
uniform sampler2D uHumidity;
uniform sampler2D uCloud;

uniform int uVisualizationMode;
// 0: composite weather view
// 1: temperature only
// 2: humidity only
// 3: wind only
// 4: cloud only
// 5: pressure (velocity magnitude)

uniform bool uShowWind;
uniform bool uShowTemp;
uniform bool uShowHumidity;
uniform bool uShowCloud;

uniform float uTime;

// Color gradients
vec3 temperatureColor(float t) {
    // Cold (blue) to Hot (red)
    vec3 cold = vec3(0.1, 0.3, 0.8);
    vec3 mild = vec3(0.3, 0.8, 0.3);
    vec3 hot = vec3(0.9, 0.3, 0.1);

    if (t < 0.5) {
        return mix(cold, mild, t * 2.0);
    } else {
        return mix(mild, hot, (t - 0.5) * 2.0);
    }
}

vec3 humidityColor(float h) {
    // Dry (brown) to Humid (blue-green)
    vec3 dry = vec3(0.6, 0.5, 0.3);
    vec3 humid = vec3(0.2, 0.6, 0.7);
    return mix(dry, humid, h);
}

vec3 cloudColor(float c, float t) {
    // Transparent to white/gray based on density
    vec3 lightCloud = vec3(0.95, 0.95, 0.98);
    vec3 darkCloud = vec3(0.3, 0.3, 0.35);

    // Darker clouds when cold, lighter when warm
    vec3 cloudBase = mix(darkCloud, lightCloud, t * 0.5 + 0.5);
    return cloudBase;
}

vec3 windColor(float u, float v) {
    // Visualize wind direction and magnitude
    float angle = atan(v, u);
    float mag = length(vec2(u, v));

    // Hue based on direction
    float hue = (angle / 3.14159265359 + 1.0) * 0.5;

    // Convert HSV to RGB
    vec3 c = vec3(hue, 0.8, mag * 10.0);
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
    vec2 uv = vTexCoord;

    float u = texture(uVelocityU, uv).r;
    float v = texture(uVelocityV, uv).r;
    float temp = texture(uTemperature, uv).r;
    float humidity = texture(uHumidity, uv).r;
    float cloud = texture(uCloud, uv).r;

    vec3 color = vec3(0.0);

    if (uVisualizationMode == 0) {
        // Composite weather view
        vec3 baseColor = temperatureColor(temp);

        // Modulate by humidity (more saturated when humid)
        baseColor = mix(baseColor * 0.7, baseColor, humidity);

        // Add cloud layer (blend based on density)
        if (cloud > 0.01) {
            vec3 cColor = cloudColor(cloud, temp);
            float alpha = smoothstep(0.0, 0.4, cloud);
            baseColor = mix(baseColor, cColor, alpha);
        }

        // Subtle wind visualization (darker in high-wind areas)
        float windMag = length(vec2(u, v));
        baseColor *= (1.0 - windMag * 2.0) * 0.3 + 0.7;

        color = baseColor;

    } else if (uVisualizationMode == 1) {
        // Temperature only
        color = temperatureColor(temp);

    } else if (uVisualizationMode == 2) {
        // Humidity only
        color = humidityColor(humidity);

    } else if (uVisualizationMode == 3) {
        // Wind only
        color = windColor(u, v);

    } else if (uVisualizationMode == 4) {
        // Cloud only
        float intensity = smoothstep(0.0, 0.5, cloud);
        color = vec3(intensity);

    } else if (uVisualizationMode == 5) {
        // Pressure/velocity magnitude
        float mag = length(vec2(u, v));
        color = vec3(mag * 5.0);
    }

    // Add subtle noise for visual interest
    float noise = fract(sin(dot(uv * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
    color += (noise - 0.5) * 0.02;

    fragColor = vec4(color, 1.0);
}
