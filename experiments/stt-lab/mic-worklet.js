// Hands microphone audio to the page in VAD-sized frames of 512 samples.
registerProcessor('frames', class extends AudioWorkletProcessor {
  frame = new Float32Array(512);
  filled = 0;

  process([[channel]]) {
    if (!channel) return true;
    this.frame.set(channel, this.filled); // render quanta are 128 samples, so 512 is always hit exactly
    this.filled += channel.length;
    if (this.filled === 512) {
      this.port.postMessage(this.frame);
      this.filled = 0;
    }
    return true;
  }
});
