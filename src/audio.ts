import type { Settings } from './save';

const melody = [60,64,67,64,62,67,69];
export const notes = ['C','D','E','G','A'];
export const phrase = [0,2,3,2,1,3,4];
const keyboard = [60,62,64,67,69];
export class WinterAudio {
  private context?: AudioContext;
  private effects?: GainNode;
  private music?: GainNode;
  private timer?: number;
  private weather?: AudioBufferSourceNode;
  private weatherGain?: GainNode;
  private environment = -1;
  private beat = 0;
  settings: Settings;
  constructor(settings: Settings) {this.settings=settings;}
  unlock() {
    if ((!this.settings.sound && !this.settings.music) || !('AudioContext' in window)) return;
    if (!this.context) {
      this.context = new AudioContext();
      this.effects=this.context.createGain();
      this.music=this.context.createGain();
      this.effects.gain.value=0;
      this.music.gain.value=0;
      this.effects.connect(this.context.destination);
      this.music.connect(this.context.destination);
    }
    void this.context.resume().catch(()=>{});
    this.apply();
  }
  apply() {
    const now=this.context?.currentTime ?? 0;
    this.effects?.gain.setTargetAtTime(this.settings.sound ? this.settings.volume : 0,now,0.12);
    this.music?.gain.setTargetAtTime(this.settings.music ? this.settings.volume : 0,now,0.35);
    if (this.context && this.settings.music && !this.timer) {
      this.playChords();
      this.timer=window.setInterval(()=>this.playChords(),5300);
    }
    if (!this.settings.music && this.timer) {
      window.clearInterval(this.timer);
      this.timer=undefined;
    }
    this.ambience(this.environment);
  }
  ambience(location: number) {
    this.environment = location;
    if(!this.context || !this.effects) return;
    if(!this.weather && this.settings.sound) {
      const rate=this.context.sampleRate;
      const buffer=this.context.createBuffer(1,rate*3,rate);
      const samples=buffer.getChannelData(0);
      let wind=0;
      for(let i=0;i<samples.length;i++){
        wind=(wind+(Math.random()*2-1)*0.024)/1.024;
        samples[i]=wind*2;
      }
      this.weather=this.context.createBufferSource();
      this.weatherGain=this.context.createGain();
      this.weatherGain.gain.value=0;
      this.weather.buffer=buffer;
      this.weather.loop=true;
      this.weather.connect(this.weatherGain).connect(this.effects);
      this.weather.start();
    }
    const amount=location===6?0.10:location===0?0.06:location===-1?0.055:0.026;
    this.weatherGain?.gain.setTargetAtTime(amount,this.context.currentTime,0.38);
  }
  private tone(midi: number, when: number, duration: number, volume: number, bus: GainNode, kind: 'bell'|'trumpet'|'strings') {
    const ctx=this.context;
    if (!ctx || document.hidden) return;
    const time=ctx.currentTime+when;
    const frequency=440*Math.pow(2,(midi-69)/12);
    const partials = kind==='trumpet' ? [1,0.32,0.16,0.06] : kind==='strings' ? [1,0.45,0.12] : [1,0.22,0.11];
    partials.forEach((weight,i)=>{
      const oscillator=ctx.createOscillator();
      const gain=ctx.createGain();
      oscillator.frequency.value=frequency*(i+1)*(kind==='bell' && i===2 ? 1.024 : 1);
      const envelope=gain.gain;
      envelope.setValueAtTime(0.0001,time);
      envelope.exponentialRampToValueAtTime(volume*weight,time+(kind==='strings'?0.20:0.032));
      envelope.exponentialRampToValueAtTime(0.0001,time+duration);
      oscillator.connect(gain).connect(bus);
      oscillator.start(time);
      oscillator.stop(time+duration+0.02);
    });
  }
  note(index: number) {
    if (this.settings.sound && this.effects) this.tone(keyboard[index]!,0,0.56,0.065,this.effects,'trumpet');
  }
  discovery() {
    if (this.settings.sound && this.effects) [72,76,79,84].forEach((m,i)=>this.tone(m,i*0.15,1.05,0.047,this.effects!,'bell'));
  }
  finish() {
    if (this.settings.music && this.music) melody.forEach((m,i)=>this.tone(m+12,i*0.43,2.1,0.041,this.music!,'bell'));
  }
  private playChords() {
    const chord=[[48,55,60,64],[45,52,60,64],[41,48,57,60],[43,50,59,62]][this.beat++%4]!;
    if (this.music) {
      chord.forEach((m,i)=>this.tone(m,i*0.16,4.35,0.021,this.music!,'strings'));
      chord.slice(1).forEach((m,i)=>this.tone(m+12,1+i*0.72,2,0.021,this.music!,'bell'));
    }
  }
}
