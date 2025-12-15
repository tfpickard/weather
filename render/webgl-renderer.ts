import { SimulationFields } from '../simulation/fields';

export type VisualizationMode =
  | 'composite'
  | 'temperature'
  | 'humidity'
  | 'wind'
  | 'cloud'
  | 'pressure';

const VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 aPosition;
in vec2 aTexCoord;

out vec2 vTexCoord;

void main() {
    vTexCoord = aTexCoord;
    gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vTexCoord;
out vec4 fragColor;

uniform sampler2D uVelocityU;
uniform sampler2D uVelocityV;
uniform sampler2D uTemperature;
uniform sampler2D uHumidity;
uniform sampler2D uCloud;

uniform int uVisualizationMode;
uniform float uTime;

vec3 temperatureColor(float t) {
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
    vec3 dry = vec3(0.6, 0.5, 0.3);
    vec3 humid = vec3(0.2, 0.6, 0.7);
    return mix(dry, humid, h);
}

vec3 cloudColor(float c, float t) {
    vec3 lightCloud = vec3(0.95, 0.95, 0.98);
    vec3 darkCloud = vec3(0.3, 0.3, 0.35);
    vec3 cloudBase = mix(darkCloud, lightCloud, t * 0.5 + 0.5);
    return cloudBase;
}

vec3 windColor(float u, float v) {
    float angle = atan(v, u);
    float mag = length(vec2(u, v));
    float hue = (angle / 3.14159265359 + 1.0) * 0.5;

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
        // Composite
        vec3 baseColor = temperatureColor(temp);
        baseColor = mix(baseColor * 0.7, baseColor, humidity);

        if (cloud > 0.01) {
            vec3 cColor = cloudColor(cloud, temp);
            float alpha = smoothstep(0.0, 0.4, cloud);
            baseColor = mix(baseColor, cColor, alpha);
        }

        float windMag = length(vec2(u, v));
        baseColor *= (1.0 - windMag * 2.0) * 0.3 + 0.7;

        color = baseColor;
    } else if (uVisualizationMode == 1) {
        color = temperatureColor(temp);
    } else if (uVisualizationMode == 2) {
        color = humidityColor(humidity);
    } else if (uVisualizationMode == 3) {
        color = windColor(u, v);
    } else if (uVisualizationMode == 4) {
        float intensity = smoothstep(0.0, 0.5, cloud);
        color = vec3(intensity);
    } else if (uVisualizationMode == 5) {
        float mag = length(vec2(u, v));
        color = vec3(mag * 5.0);
    }

    float noise = fract(sin(dot(uv * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
    color += (noise - 0.5) * 0.02;

    fragColor = vec4(color, 1.0);
}
`;

/**
 * WebGL2-based renderer for weather simulation
 */
export class WebGLRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;

  // Textures
  private velocityUTex: WebGLTexture;
  private velocityVTex: WebGLTexture;
  private temperatureTex: WebGLTexture;
  private humidityTex: WebGLTexture;
  private cloudTex: WebGLTexture;

  // Geometry
  private vao: WebGLVertexArrayObject;
  private width: number;
  private height: number;

  // Uniforms
  private uniforms: {
    velocityU: WebGLUniformLocation | null;
    velocityV: WebGLUniformLocation | null;
    temperature: WebGLUniformLocation | null;
    humidity: WebGLUniformLocation | null;
    cloud: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
  };

  constructor(canvas: HTMLCanvasElement, width: number, height: number) {
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    this.gl = gl;
    this.width = width;
    this.height = height;

    // Create shader program
    this.program = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER);

    // Create textures
    this.velocityUTex = this.createTexture(width, height);
    this.velocityVTex = this.createTexture(width, height);
    this.temperatureTex = this.createTexture(width, height);
    this.humidityTex = this.createTexture(width, height);
    this.cloudTex = this.createTexture(width, height);

    // Create fullscreen quad
    this.vao = this.createQuad();

    // Get uniform locations
    this.uniforms = {
      velocityU: gl.getUniformLocation(this.program, 'uVelocityU'),
      velocityV: gl.getUniformLocation(this.program, 'uVelocityV'),
      temperature: gl.getUniformLocation(this.program, 'uTemperature'),
      humidity: gl.getUniformLocation(this.program, 'uHumidity'),
      cloud: gl.getUniformLocation(this.program, 'uCloud'),
      mode: gl.getUniformLocation(this.program, 'uVisualizationMode'),
      time: gl.getUniformLocation(this.program, 'uTime'),
    };

    gl.clearColor(0, 0, 0, 1);
  }

  private createShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) throw new Error('Failed to create shader');

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader);
      this.gl.deleteShader(shader);
      throw new Error('Shader compilation error: ' + info);
    }

    return shader;
  }

  private createProgram(vertSource: string, fragSource: string): WebGLProgram {
    const vertShader = this.createShader(this.gl.VERTEX_SHADER, vertSource);
    const fragShader = this.createShader(this.gl.FRAGMENT_SHADER, fragSource);

    const program = this.gl.createProgram();
    if (!program) throw new Error('Failed to create program');

    this.gl.attachShader(program, vertShader);
    this.gl.attachShader(program, fragShader);
    this.gl.linkProgram(program);

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(program);
      throw new Error('Program linking error: ' + info);
    }

    this.gl.deleteShader(vertShader);
    this.gl.deleteShader(fragShader);

    return program;
  }

  private createTexture(width: number, height: number): WebGLTexture {
    const tex = this.gl.createTexture();
    if (!tex) throw new Error('Failed to create texture');

    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.R32F,
      width,
      height,
      0,
      this.gl.RED,
      this.gl.FLOAT,
      null
    );

    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.REPEAT);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.REPEAT);

    return tex;
  }

  private createQuad(): WebGLVertexArrayObject {
    const vao = this.gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO');

    this.gl.bindVertexArray(vao);

    // Positions and UVs for fullscreen quad
    const vertices = new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
      -1,  1, 0, 1,
       1, -1, 1, 0,
       1,  1, 1, 1,
    ]);

    const buffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, vertices, this.gl.STATIC_DRAW);

    const posLoc = this.gl.getAttribLocation(this.program, 'aPosition');
    const uvLoc = this.gl.getAttribLocation(this.program, 'aTexCoord');

    this.gl.enableVertexAttribArray(posLoc);
    this.gl.vertexAttribPointer(posLoc, 2, this.gl.FLOAT, false, 16, 0);

    this.gl.enableVertexAttribArray(uvLoc);
    this.gl.vertexAttribPointer(uvLoc, 2, this.gl.FLOAT, false, 16, 8);

    this.gl.bindVertexArray(null);

    return vao;
  }

  private updateTexture(texture: WebGLTexture, data: Float32Array): void {
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texSubImage2D(
      this.gl.TEXTURE_2D,
      0,
      0,
      0,
      this.width,
      this.height,
      this.gl.RED,
      this.gl.FLOAT,
      data
    );
  }

  /**
   * Update textures with simulation field data
   */
  updateFields(fields: SimulationFields): void {
    this.updateTexture(this.velocityUTex, fields.velocity.u.data);
    this.updateTexture(this.velocityVTex, fields.velocity.v.data);
    this.updateTexture(this.temperatureTex, fields.temperature.data);
    this.updateTexture(this.humidityTex, fields.humidity.data);
    this.updateTexture(this.cloudTex, fields.cloud.data);
  }

  /**
   * Render the visualization
   */
  render(mode: VisualizationMode, time: number): void {
    const gl = this.gl;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);

    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.velocityUTex);
    gl.uniform1i(this.uniforms.velocityU, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.velocityVTex);
    gl.uniform1i(this.uniforms.velocityV, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.temperatureTex);
    gl.uniform1i(this.uniforms.temperature, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.humidityTex);
    gl.uniform1i(this.uniforms.humidity, 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
    gl.uniform1i(this.uniforms.cloud, 4);

    // Set mode
    const modeIndex = ['composite', 'temperature', 'humidity', 'wind', 'cloud', 'pressure'].indexOf(mode);
    gl.uniform1i(this.uniforms.mode, modeIndex);

    gl.uniform1f(this.uniforms.time, time);

    // Draw
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  /**
   * Resize renderer
   */
  resize(width: number, height: number): void {
    this.gl.canvas.width = width;
    this.gl.canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    const gl = this.gl;
    gl.deleteTexture(this.velocityUTex);
    gl.deleteTexture(this.velocityVTex);
    gl.deleteTexture(this.temperatureTex);
    gl.deleteTexture(this.humidityTex);
    gl.deleteTexture(this.cloudTex);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
