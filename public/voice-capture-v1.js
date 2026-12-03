class NyetCommandCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frames=new Float32Array(4096);
    this.length=0;
  }
  process(inputs) {
    const channels=inputs[0];
    if(!channels?.length) return true;
    for(let i=0;i<channels[0].length;i++){
      let mono=0;
      for(const channel of channels) mono+=channel[i];
      this.frames[this.length++]=mono/channels.length;
      if(this.length===this.frames.length) {
        this.port.postMessage(this.frames,[this.frames.buffer]);
        this.frames=new Float32Array(4096);
        this.length=0;
      }
    }
    return true;
  }
}
registerProcessor('nyet-command-capture',NyetCommandCapture);
