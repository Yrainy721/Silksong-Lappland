// Exercise the game's exit flags and real tk2d frames on a test object in
// the isolated menu. Nothing here transitions a level or opens a save.
using System;
using System.IO;
using System.Linq;
using UnityEngine;

public sealed partial class LapplandQA600 {
    bool ActiveActor(tk2dSpriteAnimator a,bool door,bool running){
        return live.Present(sprite,mr,a,false,null,false,door,running);
    }
    void VerifyGates(tk2dSpriteAnimation lib,tk2dSpriteAnimation bare){
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        var start=Clip(lib,"Run");
        Set(start,0,false);
        if(!anim)anim=rig.AddComponent<tk2dSpriteAnimator>();
        int steered=0,stopped=0,native=0,pages=0,samples=0,rebound=0;
        var logFile=Path.Combine(results,@"..\gates.tsv");
        using(var report=new StreamWriter(logFile)){
          foreach(var library in new[]{lib,bare}){
            anim.Library=library;
            foreach(string name in new[]{"Run","Run Q","Walk","Walk Q","Sprint","Turn","TurnWalk","Sprint Turn",
                   "Run To Idle","Idle To Run","Idle To Run Short","Dash","Air Dash","Double Jump","Airborne","Fall","Land",
                   "Dash To Idle","Sprint Air","Sprint Air Loop","Sprint Air Short","Wall Slide","Walljump"}){
                var c=library.clips.FirstOrDefault(o=>o!=null&&o.name==name);
                if(c==null)continue;
                for(int side=0;side<2;side++){
                    anim.Stop();anim.PlayFrom(c,0f);
                    sprite.FlipX=side!=0;
                    int frames=Mathf.CeilToInt(c.frames.Length*60f/c.fps);
                    for(int q=0;q<frames;q++){
                       if(q>0)anim.UpdateAnimation(1f/60f);
                       var label=library.name+" "+name+" "+side+" "+q;
                       bool running=q<2||q>frames-3;
                       bool gate=q!=0&&q!=frames-1;
                       bool drawn=ActiveActor(anim,gate,running);
                       bool baked=!drawn&&!mr.forceRenderingOff&&!live.LiveLayer.enabled&&sprite.Collection.spriteCollectionName=="Lappland_Pages"&&
                                 mr.sharedMaterial&&mr.sharedMaterial.mainTexture&&mr.sharedMaterial.mainTexture.name.StartsWith("Lappland page ");
                       Check((drawn&&mr.forceRenderingOff&&live.LiveLayer.enabled)||baked,"exit "+label+" "+sprite.CurrentSprite.name);
                       steered++;
                       bool sample=q==1||q==frames/2||q==frames-2;
                       if(sample){
                          var body=Read();
                          Check(Area(body)>300&&Edge(body)==0,"empty or clipped "+label);
                          var skin=(drawn?live.LiveLayer:mr).GetComponent<MeshFilter>().sharedMesh;
                          var frame=skin.vertices;
                          bool retained=ActiveActor(null,true,false);
                          Check(retained==drawn&&mr.forceRenderingOff==drawn&&live.LiveLayer.enabled==drawn,"paused "+label);
                          var frozen=skin.vertices;
                          Check(frozen.SequenceEqual(frame)&&Stats(body,body,Read()).Split('\t')[4]=="0","held pose changed "+label);
                          stopped++;samples++;
                       }
                    }
                    anim.Stop();
                    for(int slot=0;slot<c.frames.Length;slot++){
                       Set(c,slot,side!=0);live.Draw(sprite,mr,null,-1,0);
                       if(!ActiveActor(null,true,false)){
                           report.WriteLine("Atlas\t"+library.name+"\t"+c.name+"\t"+slot+"\t"+sprite.CurrentSprite.name+"\t"+sprite.Collection.name);
                           if(sprite.Collection.spriteCollectionName!="Lappland_Pages")throw new Exception("Uncovered transition "+name+" "+slot+" "+sprite.CurrentSprite.name);
                       }else native++;
                    }
                    report.WriteLine("OK\t"+library.name+"\t"+name+"\t"+c.frames.Length+"\t"+side+"\t"+frames);
                }
            }
          }
          // The visible cell may temporarily differ from the new animator.
          anim.Library=lib;anim.Stop();anim.PlayFrom(Clip(lib,"Idle"),0);
          Set(Clip(lib,"Sprint"),3,true);
          Check(ActiveActor(anim,true,false)&&mr.forceRenderingOff,"stale animator");
          Check(Area(Read())>300,"stale actor blank");
          mr.enabled=false;
          Check(!ActiveActor(anim,true,false)&&!mr.forceRenderingOff&&!live.LiveLayer.enabled&&Area(Read())==0,"disabled actor left a ghost");
          mr.enabled=true;
          mr.forceRenderingOff=true;
          Check(!ActiveActor(anim,true,false)&&mr.forceRenderingOff&&!live.LiveLayer.enabled,"ignored game suppression");
          mr.forceRenderingOff=false;
          Check(ActiveActor(anim,true,false),"visible again");
          Check(ActiveActor(null,false,true),"unbound last transition cell");
          Check(!ActiveActor(null,false,true)&&!mr.forceRenderingOff&&!live.LiveLayer.enabled,"stale pose after gate");
          anim.Stop();
          int count=live.PageBindings;
          int check=0,clockless=0;
          try{
            // Compare normal atlas, detached native cells and reattachment.
            for(int phase=0;phase<3;phase++){
              if(phase==1)live.SetPageBindings(false);
              if(phase==2)live.SetPageBindings(true);
              foreach(var library in new[]{lib,bare}){
                anim.Library=library;
                foreach(string name in new[]{"Enter","Exit","Exit Door To Idle","Exit To Idle"}){
                 var c=library.clips.FirstOrDefault(o=>o!=null&&o.name==name);
                 if(c==null)continue;
                 for(int side=0;side<2;side++){
                    anim.Stop();anim.PlayFrom(c,0);
                    sprite.FlipX=side!=0;
                    for(int i=0;i<c.frames.Length;i++){
                        Set(c,i,side!=0);
                        var slot=library.name+" "+name+" "+i;
                        bool drawn=ActiveActor(anim,true,false);
                        if(phase==1){
                            Check(drawn&&mr.forceRenderingOff&&live.LiveLayer.enabled,"unbound door "+slot);
                            rebound++;
                        }else{
                            Check(!drawn&&!mr.forceRenderingOff&&sprite.Collection.spriteCollectionName=="Lappland_Pages","expected atlas "+slot);
                            pages++;
                        }
                        var body=Read();int area=Area(body);
                        Check(area>100&&Edge(body)==0,"door shape "+slot+" phase "+phase+" area "+area);
                        report.WriteLine("Door\t"+phase+"\t"+library.name+"\t"+name+"\t"+i+"\t"+side+"\t"+area);
                        if(phase==1){
                           live.Draw(sprite,mr,null,-1,0);
                           Check(ActiveActor(null,true,false)&&mr.forceRenderingOff&&Area(Read())>100,"clockless door "+slot);
                           clockless++;
                        }
                        check++;
                    }
                 }
                }
              }
            }
          }finally{
            if(live.PageBindings!=count)live.SetPageBindings(true);
          }
          Check(pages>100&&rebound*2==pages&&clockless==rebound&&check==pages+rebound&&live.PageBindings==count,"page count");
        }
        anim.Stop();anim.Library=lib;
        live.Draw(sprite,mr,null,-1,0);
        Note("Gate updates "+steered+" paused "+stopped+" resolved "+native+" samples "+samples+" doors "+pages+" unbound "+rebound+" OK");
    }
}
