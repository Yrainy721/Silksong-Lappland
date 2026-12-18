// The old air reader runs only in the QA assembly against v0.5.11 references.
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using UnityEngine;

public sealed partial class LapplandQA600 {
    static readonly string[] tools={"Parry Stance","Parry Recover","Parry Clash","Parry Dash","Parry Ready","NeedleThrow Throwing","NeedleThrow Catch","ToolThrow M","ToolThrow Q","ToolThrowAlt Q","ToolThrow Up"};
    static readonly string[] bareClips={"Airborne","Sprint Air","Sprint Air Loop","Sprint Air Short","Air Dash","Shuttlecock","Slash","SlashAlt","UpSlash"};
    static readonly string[] hooks={"Harpoon Antic","Harpoon Catch","Harpoon Catch Back"};
    static readonly string[] bareAir={"Slash","SlashAlt","UpSlash"};
    static string Label(tk2dSpriteAnimation lib,string name){
        return lib.name=="Knight"?name:"Cloakless/"+name;
    }
    static tk2dSpriteAnimation Bare(){
        var lib=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>().FirstOrDefault(b=>b&&b.name=="Hornet Cloakless Anim"&&
            b.clips!=null&&b.clips.Any(c=>c!=null&&c.name=="Airborne"));
        Check(lib,"cloakless library unavailable");
        return lib;
    }
    Lappland.Live.PackAir control;
    bool Registered {get{return control!=null;}}
    void PrepareReference(){
        string file=Path.Combine(Home,@"Packs\Lappland_Default\Stitchwork\LapplandAir-052.bin");
        if(File.Exists(file))control=new Lappland.Live.PackAir(file);
        Note(Registered?"Reference: 0.5.11 registered":"Reference: native "+live.Info.Metadata.Version);
    }
    void ExtraGround(tk2dSpriteAnimation lib,string[] names,StreamWriter writer){
        foreach(string name in names){
            var c=Clip(lib,name);
            for(int i=0;i<c.frames.Length;i++)for(int side=0;side<2;side++){
                string label=Label(lib,name);
                live.Draw(sprite,mr,null,-1,0);
                Set(c,i,side==1);
                var reference=Read();
                if(i==0&&side==0&&label=="Cloakless/Airborne")Note("Cloakless collection "+sprite.Collection.spriteCollectionName+" / "+sprite.CurrentSprite.name);
                Check(live.Draw(sprite,mr,c,i,0),"extra ground "+label+" "+i+" "+sprite.CurrentSprite.name+" "+sprite.Collection.spriteCollectionName);
                var key=Read();
                Check(live.Draw(sprite,mr,c,i,.5f),"extra mid "+label);
                writer.WriteLine(label+"\t"+i+"\t"+side+"\t"+Stats(reference,key,Read()));
            }
        }
        live.Draw(sprite,mr,null,-1,0);
    }
    void ExtraAir(tk2dSpriteAnimation lib,string[] names,StreamWriter writer){
        int count=0;
        foreach(string name in names){
            var c=Clip(lib,name);
            for(int i=0;i<c.frames.Length;i++)for(int side=0;side<2;side++){
                live.LiveEnabled=false;
                Set(c,i,side==1);
                if(Registered)Check(control.Draw(sprite,mr),"air variant "+name+" "+i);
                var reference=Read();
                if(Registered)control.Reset();
                live.LiveEnabled=true;
                Check(live.Draw(sprite,mr,c,i,0,true),"air rig "+name);
                var key=Read();
                Check(live.Draw(sprite,mr,c,i,.5f,true),"air middle "+name);
                writer.WriteLine(Label(lib,name)+" [air]\t"+i+"\t"+side+"\t"+Stats(reference,key,Read()));

                count++;
            }
        }
        Note(Label(lib,"Air comparisons ")+count+" OK");
    }
    void ExtraExits(tk2dSpriteAnimation lib,StreamWriter writer){
        var sprint=Clip(lib,"Sprint Air");
        int count=0;
        foreach(string name in lib.name=="Knight"?new[]{"Airborne","Fall"}:new[]{"Airborne"}){
            var c=Clip(lib,name);
            foreach(int start in name=="Fall"?new[]{0}:new[]{0,3,7,9})for(int side=0;side<2;side++){
                live.LiveEnabled=false;
                Set(sprint,0,side==1);
                if(Registered)control.Draw(sprite,mr);
                var refs=new Color32[3][];
                for(int n=0;n<3;n++){
                    Set(c,start+n,side==1);
                    if(Registered)Check(control.Draw(sprite,mr),"exit source "+name);
                    refs[n]=Read();
                }
                if(Registered)control.Reset();
                live.LiveEnabled=true;
                Set(sprint,0,side==1);
                Check(live.Draw(sprite,mr,sprint,0,.7f,true),"sprint");
                for(int n=0;n<3;n++){
                    Set(c,start+n,side==1);
                    Check(live.Draw(sprite,mr,c,start+n,0,true)&&live.ReturnPhase==n,"exit "+n);
                    var key=Read();
                    for(int rep=0;rep<2;rep++)Check(live.Draw(sprite,mr,c,start+n,.5f,true)&&live.ReturnPhase==n,"held exit "+n);
                    writer.WriteLine(Label(lib,name)+" [exit "+start+"]\t"+(start+n)+"\t"+side+"\t"+Stats(refs[n],key,Read()));
                    count++;
                }
                live.Draw(sprite,mr,null,-1,0);
            }
        }
        Note(Label(lib,"Sprint returns ")+count+" OK");
    }
}
