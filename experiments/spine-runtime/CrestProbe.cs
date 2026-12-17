// Title-scene checks. Lives only in the separately built, gated probe.
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;

public sealed partial class LapplandQA600 {
    static GameObject CrestFixture(HeroController.ConfigGroup g,string[] d){
        GameObject go=new GameObject(d[5]);
        go.transform.SetParent(g.ActiveRoot.transform,false);
        go.transform.localPosition=new Vector3(Number(d[8]),Number(d[9]),0);
        go.transform.localScale=new Vector3(Number(d[6]),Number(d[7]),1);
        bool child=d[0]=="5"||d[4]=="7"||d[10]=="Spin";
        if(!child)typeof(HeroController.ConfigGroup).GetField(d[10]).SetValue(g,go);
        var target=go;
        if(d[0]=="4"&&d[4]=="9"){
            target=new GameObject("damager");
            target.transform.SetParent(go.transform,false);
        }
        var poly=target.AddComponent<PolygonCollider2D>();
        poly.isTrigger=true;
        poly.points=new[]{new Vector2(0,.2f),new Vector2(-.2f,0),new Vector2(.2f,0)};
        return go;
    }
    static object Peek(object obj,string field){
        return obj.GetType().GetField(field,BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance).GetValue(obj);
    }
    float SpinError(){
        var spin=Peek(Peek(live,"uploaded"),"spin");
        var spans=(int[])Peek(spin,"core");
        var v=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh.vertices;
        var box=new Bounds(v[spans[0]],Vector3.zero);
        for(int j=0;j<spans.Length;j+=2)for(int i=spans[j];i<spans[j+1];i++)box.Encapsulate(v[i]);
        return (box.center*64f+Vector3.up*sprite.scale.y).magnitude;
    }
    static tk2dSpriteAnimationClip Clip(tk2dSpriteAnimation lib,string name){
        var c=lib.clips.FirstOrDefault(x=>x!=null&&x.name==name&&x.frames!=null&&x.frames.Length>0);
        Check(c!=null,lib.name+" missing "+name);
        return c;
    }
    void VerifyModeSwitch(tk2dSpriteAnimation warrior,tk2dSpriteAnimation shaman,HeroController.ConfigGroup beast,HeroController.ConfigGroup caster){
        var slash=Clip(warrior,"SlashAlt");
        Set(slash,2,false);
        Check(live.Draw(sprite,mr,slash,2,0,false,beast,false),"start ordinary");
        var a=Read();
        Check(live.Draw(sprite,mr,slash,2,0,false,beast,true),"start rage");
        var b=Read();
        Check(live.Draw(sprite,mr,slash,2,0,false,beast,false),"end rage");
        var c=Read();
        Check(Stats(a,b,c).Split('\t')[3]!="0"&&Stats(a,c,a).Split('\t')[4]=="0","stale rage pose");
        var air=Clip(shaman,"BindCharge Air");var land=Clip(shaman,"BindCharge Ground Land");
        Set(land,0,false);
        Check(live.Draw(sprite,mr,land,0,0,false,caster),"land alone");
        a=Read();
        for(int i=3;i<=6;i++){
            Set(air,i,false);
            Check(live.Draw(sprite,mr,air,i,.6f,true,caster),"held cast");
            Set(land,0,false);
            Check(live.Draw(sprite,mr,land,0,0,false,caster),"channel land");
            b=Read();
            Check(Stats(a,b,a).Split('\t')[3]!="0","lost channel");
            live.LiveEnabled=false;live.LiveEnabled=true;
            Check(live.Draw(sprite,mr,land,0,0,false,caster),"cancel land");
            c=Read();
            Check(Stats(a,c,a).Split('\t')[4]=="0","held after cancel");
        }
        Note("Rage switch, channel continuity and release OK");
    }
    IEnumerator VerifyCrests(tk2dSpriteAnimation knight){
        var rows=File.ReadAllLines(Path.Combine(results,@"..\crests.tsv")).Select(r=>r.Split('\t')).ToArray();
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        var library=new Dictionary<string,tk2dSpriteAnimation>();
        library["Knight"]=knight;
        foreach(string name in rows.Select(d=>d[11]).Distinct().Where(s=>s!="Knight")){
            var item=libs.FirstOrDefault(x=>x&&x.name==name&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="Slash_Charged"));
            Check(item,"unloaded library "+name);library[name]=item;
        }
        var warrior=library["Hornet CrestWeapon Warrior Anim"];
        var shaman=library["Hornet CrestWeapon Shaman Anim"];
        var beast=FakeGroup("Warrior");var caster=FakeGroup("Shaman");var unknown=FakeGroup("Unknown");
        var objects=new Dictionary<string,GameObject>();
        foreach(var d in rows){
            string id=d[0]+d[4];
            if(d[4]=="0"||objects.ContainsKey(id))continue;
            objects[id]=CrestFixture(d[0]=="4"?caster:beast,d);
        }
        var needle=GlobalSettings.Gameplay.LongNeedleMultiplier;
        int total=0,missed=0,tips=0,changed=0,shifted=0,spinning=0,clock=0;
        float error=0f;
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        var channel=Clip(shaman,"BindCharge Air");
        // Verify actual clip definitions before doing expensive pixel reads.
        foreach(var d in rows.Where(s=>s[3]=="main")){
            var g=d[0]=="4"?caster:beast;
            var clip=Clip(library[d[11]],d[1]);int i=int.Parse(d[2]);
            Set(clip,i,false);
            if(!live.Draw(sprite,mr,clip,i,0,false,g,d[0]=="5")){
                if(missed++<20)Note("Unmatched "+d[0]+"/"+d[1]+"/"+i+" "+sprite.CurrentSprite.name);
            }
        }
        Check(missed==0,"unmatched crest cells "+missed);
        VerifyModeSwitch(warrior,shaman,beast,caster);
        using(var output=new StreamWriter(Path.Combine(results,@"..\crest-pixels.tsv"))){
          output.AutoFlush=true;
          foreach(var d in rows){
            if(!Title)throw new Exception("Left title");
            var g=d[0]=="4"?caster:beast;bool rage=d[0]=="5";
            var clip=Clip(library[d[11]],d[1]);int i=int.Parse(d[2]);
            string key=string.Join("-",d.Take(4).ToArray());bool air=d[3]=="air";
            var fixture=d[4]=="0"?null:objects[d[0]+d[4]];
            var baseScale=new Vector3(Number(d[6]),Number(d[7]),1);
            var factor=d[12]=="2"?new Vector2(1.1f,1.1f):d[12]=="1"?
                (d[4]=="3"?new Vector2(needle.y,needle.x):needle):Vector2.one;
            int count=int.Parse(d[13]);
            for(int side=0;side<2;side++){
                bool flip=side==1;
                Set(clip,i,flip);
                Check(!live.Draw(sprite,mr,clip,i,0,air,unknown,rage)&&!mr.forceRenderingOff,"unknown crest hijacked "+key);
                if(d[3].StartsWith("p")){
                    int j=int.Parse(d[3].Substring(1));
                    Set(channel,4+j,flip);
                    Check(live.Draw(sprite,mr,channel,4+j,.8f,true,g),"channel entry");
                    Set(clip,i,flip);
                }
                if(fixture)fixture.transform.localScale=baseScale;
                Check(live.Draw(sprite,mr,clip,i,0,air,g,rage),"crest "+key);
                Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"double draw "+key);
                var a=Read();
                if(!flip)Snapshot(key+"-key");
                if(count==2){
                    for(int u=0;u<=4;u++){
                        Check(live.Draw(sprite,mr,clip,i,u*.25f,air,g,rage),"turn");
                        error=Math.Max(error,SpinError());spinning++;
                    }
                }
                Check(live.Draw(sprite,mr,clip,i,.5f,air,g,rage),"interpolation "+key);
                var mid=Read();
                if(!flip)Snapshot(key+"-mid");
                if(fixture)fixture.transform.localScale=Vector3.Scale(baseScale,new Vector3(factor.x,factor.y,1));
                Check(live.Draw(sprite,mr,clip,i,0,air,g,rage),"extension "+key);
                var b=Read();
                if(!flip&&d[12]!="0")Snapshot(key+"-long");
                var stats=Stats(a,b,mid).Split('\t');
                if(stats[3]!="0"||stats[0]!=stats[1])changed++;
                if(fixture&&g==caster&&i==1){
                    var origin=fixture.transform.localPosition;
                    fixture.transform.localPosition+=new Vector3(-.65f,.15f,0);
                    Check(live.Draw(sprite,mr,clip,i,0,air,g,rage),"travel");
                    Check(Stats(b,b,Read()).Split('\t')[4]=="0","travelling hilt "+key);
                    fixture.transform.localPosition=origin;shifted++;
                }
                int gap=0,longGap=0;
                for(int k=0;k<count;k++){
                    int o=14+k*7;float x=Number(d[o]),y=Number(d[o+1]);
                    float ex=x+Number(d[o+2])*(factor.x-1)+Number(d[o+4])*(factor.y-1);
                    float ey=y+Number(d[o+3])*(factor.x-1)+Number(d[o+5])*(factor.y-1);
                    gap=Math.Max(gap,Gap(a,x,y,flip));longGap=Math.Max(longGap,Gap(b,ex,ey,flip));
                    tips++;
                }
                Check(Edge(a)+Edge(b)+Edge(mid)==0,"clipping "+key);
                output.WriteLine(string.Join("\t",new[]{key,side.ToString(),stats[0],stats[1],stats[5],
                   gap.ToString(),longGap.ToString(),stats[3],stats[4],count.ToString()}));
                if(fixture)fixture.transform.localScale=baseScale;
                total++;
            }
            if(total%24==0)yield return null;
          }
        }
        Note("Extra "+total+" samples tips "+tips+" extended "+changed+" travel "+shifted+" spin "+spinning+" error "+error.ToString("F6",System.Globalization.CultureInfo.InvariantCulture));
        Check(total==rows.Length*2&&shifted>=14&&spinning>200&&error<.002f,"coverage");
        foreach(var d in rows.Where(s=>s[2]=="0"&&s[3]=="main")){
            var lib=library[d[11]];
            var c=Clip(lib,d[1]);
            var g=d[0]=="4"?caster:beast;
            anim.Stop();anim.Library=lib;anim.PlayFrom(c,0);
            int n=Mathf.CeilToInt(60f*c.frames.Length/c.fps);
            if(c.wrapMode!=tk2dSpriteAnimationClip.WrapMode.Once)n*=2;
            for(int t=0;t<n;t++){
                if(t>0)anim.UpdateAnimation(1/60f);
                Check(live.Follow(sprite,mr,anim,false,g,d[0]=="5"),"crest clock "+d[1]+" "+t);
                clock++;
            }
        }
        Note("Beast and Shaman clocks "+clock);
        anim.Stop();anim.Library=knight;
        live.Draw(sprite,mr,null,-1,0);
        Destroy(beast.ActiveRoot);Destroy(caster.ActiveRoot);Destroy(unknown.ActiveRoot);
    }
}
