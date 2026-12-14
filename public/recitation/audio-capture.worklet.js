class RecitationCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.offset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    const channel = input && input[0];
    if (!channel) return true;

    let sum = 0;
    for (let index = 0; index < channel.length; index += 1) {
      const sample = channel[index];
      this.buffer[this.offset] = sample;
      this.offset += 1;
      sum += sample * sample;

      if (this.offset === this.buffer.length) {
        const chunk = this.buffer;
        this.buffer = new Float32Array(2048);
        this.offset = 0;
        this.port.postMessage(
          {
            type: "audio",
            samples: chunk,
            rms: Math.sqrt(sum / channel.length),
          },
          [chunk.buffer],
        );
      }
    }

    return true;
  }
}

registerProcessor("recitation-capture", RecitationCaptureProcessor);
