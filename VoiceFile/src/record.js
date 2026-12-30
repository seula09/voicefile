class MicCapture extends AudioWorkletProcessor{
 constructor(){super();this.block=new Float32Array(1024);this.at=0}
 process(inputs){
  const input=inputs[0][0]
  if(input)for(const v of input){
   this.block[this.at++]=v
   if(this.at===this.block.length){this.port.postMessage(this.block);this.at=0}
  }
  return true
 }
}
registerProcessor('voicefile-recorder',MicCapture)
