export type StoryKind='picnic'|'sandcastle';
export type Beat='arrival'|'welcome'|'sharing'|'seating'|'eating'|'preparing'|'building'|'growing'|'celebrating'|'complete';
interface Segment { beat:Exclude<Beat,'complete'>; seconds:number }
const scripts:Record<StoryKind,Segment[]>={
  picnic:[
    {beat:'arrival',seconds:1.55},{beat:'welcome',seconds:1.85},{beat:'sharing',seconds:2.8},
    {beat:'seating',seconds:1.25},{beat:'eating',seconds:4.15},{beat:'celebrating',seconds:2.5}
  ],
  sandcastle:[
    {beat:'arrival',seconds:1.55},{beat:'welcome',seconds:1.85},{beat:'preparing',seconds:1.6},{beat:'building',seconds:4.65},
    {beat:'growing',seconds:2.75},{beat:'celebrating',seconds:2.65}
  ]
};
export class Cinematic {
  private index=0;
  elapsed=0;
  private readonly scenes:Segment[];
  constructor(kind:StoryKind) { this.scenes=scripts[kind]; }
  get beat():Beat { return this.scenes[this.index]?.beat??'complete'; }
  get fraction() { return this.scenes[this.index]?this.elapsed/this.scenes[this.index].seconds:1; }
  advance(seconds:number) {
    const previous=this.beat;
    this.elapsed+=seconds;
    while(this.scenes[this.index]&&this.elapsed>=this.scenes[this.index].seconds) {
      this.elapsed-=this.scenes[this.index].seconds;
      this.index++;
    }
    return previous!==this.beat;
  }
  skip() { this.index=this.scenes.length;this.elapsed=0; }
}
