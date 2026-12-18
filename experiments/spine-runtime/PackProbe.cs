// Title only. Compare the default rig against the installed sprites with
// no external LapplandAir component. Exercise the real F8 property setter.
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
    static HashSet<string> ReadAddresses(bool boc){
        string slug=boc?"Lappland_ElegantOmen":"Lappland_Default";
        var keys=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using(var r=new BinaryReader(File.OpenRead(Path.Combine(Home,"Packs",slug,"Stitchwork","LapplandAir-052.bin")))){
            Check(r.ReadUInt32()==0x3541504c,"sprite pack magic");
            int count=r.ReadInt32();
            for(int i=0;i<count;i++){
                string key=Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
                Check(keys.Add(key),"duplicate "+key);
                r.ReadBytes(8);
                int size=r.ReadInt32();r.BaseStream.Position+=size;
            }
            Check(r.BaseStream.Position==r.BaseStream.Length&&keys.Count==287,"pack address count");
        }
        return keys;
    }
    void CheckPackPaint(string name){
        var state=new MaterialPropertyBlock();
        mr.GetPropertyBlock(state);
        var tex=state.GetTexture("_MainTex");
        Check(tex&&String.Equals(tex.name,"Lappland pack "+name,StringComparison.OrdinalIgnoreCase),"wrong pack texture "+name);
        Check(!mr.forceRenderingOff&&(!live.LiveLayer||!live.LiveLayer.enabled),"two bodies "+name);
        Check(live.PackTextureCount>0&&live.PackTextureCount<=24,"texture budget");
    }
    // Real cells are chosen by sprite name across libraries, including
    // reused frame slots and the two independent dagger attack clips.
    void VerifyPack(tk2dSpriteAnimation knight,tk2dSpriteAnimation bare,bool boc){
        Check(!BepInEx.Bootstrap.Chainloader.PluginInfos.ContainsKey("local.lappland.air"),"external selector present");
        Check(live.PackTextureCount==0,"prewarmed pack");
        var state=new MaterialPropertyBlock();
        var hook=Clip(knight,"Harpoon Antic");
        Set(hook,0,false);
        if(!boc)Check(!live.DrawPackAir(sprite,mr,true)&&live.PackTextureCount==0,"overlay during live playback");
        live.LiveEnabled=false;
        Check(!live.DrawPackAir(sprite,mr,false)&&live.PackTextureCount==0,"ground allocated air texture");
        var ground=Read();
        Check(live.DrawPackAir(sprite,mr,true),"pack first draw");
        var sample=Read();
        Check(Stats(ground,ground,sample).Split('\t')[4]!="0"&&Area(sample)>500,"ground/air identical");
        Check(live.DrawPackAir(sprite,mr,true)&&live.PackTextureCount==1,"held frame decoded again");
        Check(Stats(sample,sample,Read()).Split('\t')[4]=="0","pack frame unstable");
        mr.GetPropertyBlock(state);
        state.SetFloat("_FlashAmount",.62f);mr.SetPropertyBlock(state);
        state.SetFloat("_FlashAmount",0f);mr.SetPropertyBlock(state);
        Check(!live.DrawPackAir(sprite,mr,false),"pack remained on ground");
        mr.GetPropertyBlock(state);
        Check(!state.GetTexture("_MainTex")&&state.GetFloat("_FlashAmount")==0f,"stale flash or image");
        mr.SetPropertyBlock(null);
        var names=ReadAddresses(boc);
        foreach(var lib in Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>()){
            if(!lib||lib.clips==null)continue;
            foreach(var clip in lib.clips){
                if(clip==null||clip.frames==null)continue;
                for(int j=0;j<clip.frames.Length;j++){
                    var f=clip.frames[j];
                    if(f==null||!f.spriteCollection||f.spriteId<0)continue;
                    var defs=f.spriteCollection.spriteDefinitions;
                    if(defs==null||f.spriteId>=defs.Length||defs[f.spriteId]==null)continue;
                    string key=defs[f.spriteId].name;
                    if(String.IsNullOrEmpty(key)||!names.Contains(key))continue;
                    Set(clip,j,names.Count%2==1);
                    Check(live.DrawPackAir(sprite,mr,true),"missing pack air "+key+" "+lib.name);
                    CheckPackPaint(key);names.Remove(key);
                }
            }
        }
        foreach(var lib in new[]{knight,bare}){
            foreach(string name in lib==knight?new[]{"Airborne","Fall"}:new[]{"Airborne"}){
                var c=Clip(lib,name);
                foreach(int start in name=="Fall"?new[]{0}:new[]{0,3,7,9}){
                    Set(Clip(lib,"Sprint Air"),0,false);
                    live.DrawPackAir(sprite,mr,true);
                    for(int n=0;n<3;n++){
                        Set(c,start+n,false);
                        string key="~"+n+":"+sprite.CurrentSprite.name;
                        Check(live.DrawPackAir(sprite,mr,true),"pack exit "+key);
                        CheckPackPaint(key);
                        Check(names.Remove(key),"duplicate exit "+key);
                        Check(live.DrawPackAir(sprite,mr,true),"held exit "+key);
                        CheckPackPaint(key);
                    }
                }
            }
        }
        Check(names.Count==0,"unseen pack cells "+names.Count+" "+String.Join(",",names.Take(6).ToArray()));
        Check(live.PackTextureCount==24,"cache not bounded");
        Set(hook,0,false);
        Check(live.DrawPackAir(sprite,mr,true),"read after eviction");
        Check(Stats(sample,sample,Read()).Split('\t')[4]=="0","eviction changed image");
        live.LiveEnabled=true;
        mr.GetPropertyBlock(state);
        Check(!state.GetTexture("_MainTex")&&live.PackTextureCount==0,"stale pack after toggle");
        Check(Stats(ground,ground,Read()).Split('\t')[4]=="0","sprite restore");
        if(!boc){
            Check(live.Draw(sprite,mr,hook,0,0,true)&&live.PackTextureCount==0,"re-enter rig");
            live.Draw(sprite,mr,null,-1,0);
        }
        Note("Sprite compatibility "+(boc?"boc":"base")+" 287 cache 0/24/0 restore OK");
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
                Check(live.DrawPackAir(sprite,mr,true),"air variant "+name+" "+i);
                var reference=Read();
                live.LiveEnabled=true;
                Check(live.Draw(sprite,mr,c,i,0,true),"air rig "+name);
                var key=Read();
                Check(live.Draw(sprite,mr,c,i,.5f,true),"air middle "+name);
                writer.WriteLine(Label(lib,name)+" [air]\t"+i+"\t"+side+"\t"+Stats(reference,key,Read()));
                Check(live.PackTextureCount==0,"active rig retaining sprite cache");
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
                live.DrawPackAir(sprite,mr,true);
                var refs=new Color32[3][];
                for(int n=0;n<3;n++){
                    Set(c,start+n,side==1);
                    Check(live.DrawPackAir(sprite,mr,true),"exit source "+name);
                    refs[n]=Read();
                }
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
