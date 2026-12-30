// Deterministic noise bursts for waveform and transport tests.
export function testAudio(){
  const rate=11025,length=rate*60,buffer=Buffer.alloc(44+length*2)
  buffer.write('RIFF');buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVEfmt ',8)
  buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22)
  buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34)
  buffer.write('data',36);buffer.writeUInt32LE(length*2,40)
  let seed=78
  for(let i=0;i<length;i++){
    const t=i/rate,v=(seed=seed*16807%2147483647)/1073741824-1
    const strength=[.2,.55,.36,.43,.94,.78,.7,.23,.12,.8,.9,.47][Math.floor(t/5)]
    const hit=Math.exp(-9*(t%.5))
    buffer.writeInt16LE(Math.round(30000*v*strength*(.1+.9*hit)),44+i*2)
  }
  return buffer
}
