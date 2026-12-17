// QA only. No gameplay objects or gear are modified.
using System;
using System.IO;
using System.Linq;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;

public sealed partial class LapplandQA600 {
    static float Number(string s){return float.Parse(s,CultureInfo.InvariantCulture);}
    static int Gap(Color32[] buffer,float x,float y,bool flipped){
        int X=Mathf.RoundToInt(W/2+(flipped?x:-x)-.5f),Y=Mathf.RoundToInt(H/2-y-.5f),best=10000;
        for(int i=-14;i<=14;i++)for(int j=-14;j<=14;j++){
            if(X+i<0||Y+j<0||X+i>=W||Y+j>=H)continue;
            if(buffer[(Y+j)*W+X+i].a>=100)best=Math.Min(best,i*i+j*j);
        }
        return best;
    }
    static string Round(float f){return f.ToString("F3",CultureInfo.InvariantCulture);}
    static int Edge(Color32[] a){
        int n=0;
        for(int i=0;i<a.Length;i++)if(a[i].a>=64&&(i<W||i>=W*(H-1)||i%W==0||i%W==W-1))n++;
        return n;
    }
    void ResetView(int width,int height){
        cam.targetTexture=null;
        RenderTexture.ReleaseTemporary(rt);
        Destroy(tex);
        W=width;H=height;
        cam.orthographicSize=H/128f;
        rt=RenderTexture.GetTemporary(W,H,16,RenderTextureFormat.ARGB32);
        cam.targetTexture=rt;tex=new Texture2D(W,H,TextureFormat.RGBA32,false);
    }
    static HeroController.ConfigGroup FakeGroup(string name){
        var g=new HeroController.ConfigGroup();
        g.ActiveRoot=new GameObject(name);
        g.ActiveRoot.transform.position=new Vector3(17000,17000,0);
        return g;
    }
    static GameObject Fixture(HeroController.ConfigGroup g,string[] d){
        var go=new GameObject(d[5]);
        go.transform.SetParent(g.ActiveRoot.transform,false);
        go.transform.localPosition=new Vector3(Number(d[8]),Number(d[9]),0);
        go.transform.localScale=new Vector3(Number(d[6]),Number(d[7]),1);
        if(d[5]!="RecoilStab")typeof(HeroController.ConfigGroup).GetField(d[5]).SetValue(g,go);
        var poly=go.AddComponent<PolygonCollider2D>();
        poly.isTrigger=true;
        poly.points=new[]{new Vector2(.2f,.2f),new Vector2(-.2f,.2f),new Vector2(0f,-.2f)};
        return go;
    }
    void VerifyChargeAndSwitch(tk2dSpriteAnimation lib,HeroController.ConfigGroup hunter,HeroController.ConfigGroup scythe){
        var c=lib.clips.First(cl=>cl!=null&&cl.name=="Slash_Charged");
        var fx=hunter.ChargeSlash.transform;
        var shapes=new PolygonCollider2D[2];
        for(int j=0;j<2;j++){
            var n=new GameObject(j==0?"slash 01":"slash 02");
            n.transform.SetParent(fx,false);
            n.transform.localScale=Vector3.one;
            // This is an inert shape in the probe, never a gameplay hitbox.
            var test=n.AddComponent<PolygonCollider2D>();
            test.isTrigger=true;
            test.points=new[]{new Vector2(-4.3f,0),Vector2.zero,new Vector2(0,1)};
            test.enabled=false;shapes[j]=test;
        }
        for(int j=0;j<2;j++){
            int frame=j==0?4:7;
            Set(c,frame,false);
            live.Draw(sprite,mr,c,frame,.1f,false,scythe);
            Check(live.Draw(sprite,mr,c,frame,0,false,hunter),"charge standby");
            var before=Read();
            shapes[j].enabled=true;
            Check(live.Draw(sprite,mr,c,frame,0,false,hunter),"charge active");
            var moving=Read();
            Check(Stats(before,before,moving).Split('\t')[4]!="0","charge shape ignored");
            shapes[j].enabled=false;
            Check(live.Draw(sprite,mr,c,frame,0,false,hunter),"charge finished");
            Check(Stats(before,before,Read()).Split('\t')[4]=="0","charge stale scale");
        }
        Note("Two independent charged colliders and release OK");
    }
    IEnumerator VerifyAttacks(tk2dSpriteAnimation knight){
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        var dagger=libs.FirstOrDefault(x=>x&&x.name=="Hornet CrestWeapon Dagger Anim"&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="Wanderer Dash Attack"));
        var reaper=libs.FirstOrDefault(x=>x&&x.name=="Hornet CrestWeapon Scythe Anim"&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="UpSlash"));
        Check(dagger&&reaper,"crest libraries not loaded");
        var hunter=FakeGroup("Default");var wander=FakeGroup("Wanderer");var scythe=FakeGroup("Scythe");var unknown=FakeGroup("Unknown");
        var rows=File.ReadAllLines(Path.Combine(results,@"..\strikes.tsv")).Select(r=>r.Split('\t')).ToArray();
        var sources=new Dictionary<string,GameObject>();
        foreach(var row in rows){
            string key=row[0]+row[5];if(sources.ContainsKey(key))continue;
            sources[key]=Fixture(row[0]=="1"?hunter:wander,row);
        }
        Vector2 k=GlobalSettings.Gameplay.LongNeedleMultiplier;
        Note("Long needle multiplier "+Round(k.x)+" "+Round(k.y));
        Check(k.x>=1&&k.y>=1&&k.x+k.y>2,"Missing multiplier");
        ResetView(960,640);
        int n=0,missing=0,held=0,extended=0,spare=0;
        string path=Path.Combine(results,@"..\attack-pixels.tsv");
        using(var output=new StreamWriter(path)){
          output.AutoFlush=true;
          foreach(var row in rows){
            var group=row[0]=="1"?hunter:wander;
            var lib=row[0]=="1"?knight:dagger;
            var c=lib.clips.First(item=>item!=null&&item.name==row[1]);
            int i=int.Parse(row[2]);bool air=row[3]=="air";
            string key=row[0]+"-"+row[1]+"-"+row[2]+"-"+row[3];
            var fixture=sources[row[0]+row[5]];
            var ordinary=new Vector3(Number(row[6]),Number(row[7]),1);
            var factor=row[10]=="0"?Vector2.one:(row[4]=="3"?new Vector2(k.y,k.x):k);
            float x=Number(row[11]),y=Number(row[12]);
            float ex=x+Number(row[13])*(factor.x-1)+Number(row[15])*(factor.y-1);
            float ey=y+Number(row[14])*(factor.x-1)+Number(row[16])*(factor.y-1);
            for(int side=0;side<2;side++){
                bool flip=side==1;
                Set(c,i,flip);
                fixture.transform.localScale=ordinary;
                Check(!live.Draw(sprite,mr,c,i,0,air,unknown)&&!mr.forceRenderingOff,"Unknown crest accepted");
                spare++;
                if(!live.Draw(sprite,mr,c,i,0,air,group)){
                    if(missing++<18)Note("No attack "+key+" found "+sprite.CurrentSprite.name+" id "+sprite.spriteId);
                    continue;
                }
                var normal=Read();
                if(!flip)Snapshot(key+"-key");
                Check(live.Draw(sprite,mr,c,i,.5f,air,group),"midpoint");
                var mid=Read();
                if(!flip)Snapshot(key+"-mid");
                fixture.transform.localScale=new Vector3(ordinary.x*factor.x,ordinary.y*factor.y,1);
                Check(live.Draw(sprite,mr,c,i,0,air,group),"extended");
                var longer=Read();
                if(!flip&&row[10]=="1")Snapshot(key+"-long");
                Check(live.Draw(sprite,mr,c,i,0,air,group),"repeated");
                var stats=Stats(normal,longer,mid).Split('\t');
                if(stats[3]!="0"||stats[0]!=stats[1])extended++;
                if(row[10]=="0"||row[17]=="0"){
                    Check(stats[3]=="0"&&stats[0]==stats[1],"unexpected extension "+key);
                    held++;
                }
                int hit=Gap(normal,x,y,flip),longHit=Gap(longer,ex,ey,flip);
                Check(Edge(normal)+Edge(mid)+Edge(longer)==0,"clipped "+key);
                output.WriteLine(String.Join("\t",new[]{key,side.ToString(),stats[0],stats[1],stats[5],
                  hit.ToString(),longHit.ToString(),stats[3],stats[4],Round(x),Round(y),Round(ex),Round(ey)}));
                fixture.transform.localScale=ordinary;
                n++;
            }
            if(n%28==0)yield return null;
          }
        }
        Note("Attacks "+n+" missed "+missing+" extended "+extended+" fixed "+held+" guarded "+spare);
        Check(missing==0&&n==rows.Length*2&&extended>50,"attack rows "+missing);
        int reaperFrames=0,clock=0;
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        foreach(var c in reaper.clips.Where(x=>x!=null&&x.frames!=null&&rows.Any(r=>r[1]==x.name))){
            for(int i=0;i<c.frames.Length;i++){
                Set(c,i,false);
                Check(live.Draw(sprite,mr,c,i,.4f,false,scythe)&&mr.forceRenderingOff&&live.LiveLayer.enabled,"real reaper frame "+c.name);
                reaperFrames++;
            }
        }
        Check(reaperFrames>10,"Scythe missing");
        foreach(var row in rows.Where(d=>d[2]=="0"&&d[3]=="main")){
            var lib=row[0]=="1"?knight:dagger;
            var g=row[0]=="1"?hunter:wander;
            var c=lib.clips.First(item=>item!=null&&item.name==row[1]);
            anim.Stop();anim.Library=lib;anim.PlayFrom(c,0);
            int frames=Mathf.CeilToInt(60*c.frames.Length/c.fps);
            for(int i=0;i<frames;i++){
                if(i>0)anim.UpdateAnimation(1/60f);
                Check(live.Follow(sprite,mr,anim,false,g),"attack clock "+c.name+" "+i);
                if(i==1){
                    live.LiveEnabled=false;
                    Check(!mr.forceRenderingOff&&!live.LiveLayer.enabled,"switch off");
                    live.LiveEnabled=true;
                    Check(live.Follow(sprite,mr,anim,false,g),"switch on");
                }
                clock++;
            }
        }
        VerifyChargeAndSwitch(knight,hunter,unknown);
        Note("Crest clocks "+clock+" matched Reaper frames "+reaperFrames);
        anim.Stop();anim.Library=knight;
        live.Draw(sprite,mr,null,-1,0);
        Destroy(hunter.ActiveRoot);Destroy(wander.ActiveRoot);Destroy(scythe.ActiveRoot);Destroy(unknown.ActiveRoot);
    }
}
