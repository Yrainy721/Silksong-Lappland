// Replay the five Knight clawline clips in the existing isolated title rig.
// Inspect the actual material points after skinning, not an animation key.
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
public sealed partial class LapplandQA600 {
    static float Angle611(Array pose,int bone){
        object b=pose.GetValue(bone);
        return Mathf.Atan2((float)Field604(b,"s"),(float)Field604(b,"c"))*Mathf.Rad2Deg;
    }
    void VerifyHarpoon(tk2dSpriteAnimation knight) {
        bool inspect=File.Exists(Path.Combine(results,@"..\harpoon-only.flag"));
        bool requireForward=!inspect||File.Exists(Path.Combine(results,@"..\require-guard.flag"));
        var bank=Field604(live,"bank");
        var pose=(Array)Field604(bank,"bones");
        var rest=Clip(knight,"Land");
        live.Draw(sprite,mr,null,-1,0f);
        Set(rest,0,false);
        Check(live.Draw(sprite,mr,rest,0,0f),"clawline reference");
        flowMap.Clear();
        Endpoints610(true);
        // Name : duration (ms) : airborne : direction : first cell.
        // The one-frame Dash can be held by the game. Probe both the held
        // mesh and a fresh solve with the same fractional pose.
        string[][] scripts={
            new[]{"Airborne:210:1:1:2","Harpoon Antic:150:1","Harpoon Throw:150:1","Harpoon Dash:120:1","Harpoon Catch:100:1","Fall:160:1","Land:124:0"},
            new[]{"Airborne:156:1:1:5","Harpoon Antic:150:1","Harpoon Throw:150:1","Harpoon Dash:120:1","Harpoon Catch Back:100:1:-1","Fall:116:1:-1","Land:125:0:-1"},
            new[]{"Idle:112:0","Harpoon Antic:150:0","Harpoon Throw:150:0","Harpoon Dash:84:1","Harpoon Catch:100:0","Idle:176:0"},
            new[]{"Run:136:0","Harpoon Antic:150:0","Harpoon Throw:150:1","Harpoon Catch Back:100:0","Run:174:0"},
            new[]{"Fall:118:1","Harpoon Antic:66:1","Harpoon Throw:55:1","Harpoon Catch:76:1","Airborne:124:1:1:7"},
            new[]{"Hop:130:1","Harpoon Throw:46:1","Harpoon Dash:91:1","Fall:151:1"},
            new[]{"Double Jump:127:1:1:8","Harpoon Antic:83:1","Harpoon Throw:124:1","Harpoon Dash:44:1","Harpoon Catch Back:75:1","Airborne:142:1:1:4"},
            new[]{"Air Dash:155:1","Harpoon Antic:150:1","Harpoon Throw:150:1","Harpoon Dash:127:1","Harpoon Catch:99:1","Airborne:150:1:1:5"},
            new[]{"Harpoon Dash:120:1","Harpoon Catch Back:100:0:-1","Land:139:0:-1"},
            new[]{"Harpoon Antic:150:0","Harpoon Throw:150:0","Harpoon Catch:100:0","Harpoon Antic:120:1","Harpoon Throw:150:1","Harpoon Dash:87:1","Fall:155:1"},
            new[]{"Harpoon Antic:150:1","Harpoon Throw:150:1","Harpoon Dash:39:1","Harpoon Catch:100:1","Harpoon Antic:92:1:-1","Harpoon Throw:110:1:-1","Harpoon Dash:53:1:-1","Fall:170:1:-1"},
            new[]{"Fall:125:1","Harpoon Antic:112:1","Harpoon Throw:97:1","Harpoon Dash:133:1","Land:133:0","Run:158:0"}
        };
        int paths=0,samples=0,held=0;
        using(var w=new StreamWriter(Path.Combine(results,@"..\harpoon.tsv"))){
            for(int p=0;p<scripts.Length;p++)foreach(int hz in new[]{30,60,120,144})
            foreach(int face in new[]{-1,1})foreach(bool on in new[]{false,true}){
                live.Draw(sprite,mr,null,-1,0f); live.Dynamics=on;
                for(int step=0;step<scripts[p].Length;step++){
                    var spec=scripts[p][step].Split(':'); string name=spec[0];
                    var c=Clip(knight,name);
                    bool air=spec[2]=="1",dash=name=="Harpoon Dash",hook=name.StartsWith("Harpoon ",StringComparison.Ordinal);
                    float first=spec.Length>4?int.Parse(spec[4]):0f;
                    int dir=face*(spec.Length>3?int.Parse(spec[3]):1);
                    int count=Mathf.CeilToInt(int.Parse(spec[1])*.001f*hz-.0001f);
                    if(!dash) count=Math.Min(count,Mathf.CeilToInt((c.frames.Length-first)*hz/c.fps-.0001f));
                    Check(count>0,name+" invalid length");
                    var speed=new Vector2(dir*(dash?24f:name=="Idle"?0f:8f),air?name=="Fall"?-12f:hook?0f:6f:0f);
                    string prefix=p+"\t"+hz+"\t"+face+"\t"+(on?1:0)+"\t"+step+"\t"+name+"\t"+dir+"\t"+(air?1:0)+"\t";
                    for(int tick=0;tick<count;tick++){
                        float key=Mathf.Min(c.frames.Length-.001f,first+tick*c.fps/hz);
                        int i=(int)key;
                        Set(c,i,dir>0);
                        Check(live.Draw(sprite,mr,c,i,key-i,air,null,false,speed,dir,1f/hz),"clawline missing "+name);
                        Check(mr.forceRenderingOff&&live.LiveLayer.enabled&&live.MotionDirection==dir,"clawline facing "+name);
                        uint hash=Sample608(null,null);
                        var tips=Endpoints610();
                        Vector3 ta=mesh608[tips[0]],tb=mesh608[tips[1]];
                        w.Write(prefix+tick+"\t"+Round(key)+"\t"+hash+"\t"+lastBoot608);
                        foreach(int bone in new[]{22,23,38,25})w.Write("\t"+XY(Pivot608(pose,bone))+"\t"+Round(Angle611(pose,bone)));
                        w.WriteLine("\t"+XY(new Vector2(ta.x*dir*64f,-ta.y*64f))+"\t"+XY(new Vector2(tb.x*dir*64f,-tb.y*64f))+
                            "\t"+XY(Pivot608(pose,12))+"\t"+XY(Pivot608(pose,28))+"\t"+XY(live.MotionHead));
                        if(tick==0||tick==count-1||dash){
                            Check(live.Draw(sprite,mr,c,i,key-i,air,null,false,speed,dir,1f/hz)&&Sample608(null,null)==hash,"clawline held "+name);
                            held++;
                        }
                        if(inspect&&hz==60&&on&&face==-1&&(p==0||p==2||p==3||p==8||p==7)&&
                            (tick==0||tick==count-1||hook&&tick%3==0||hook&&step==1&&tick<6)){
                            Read();Snapshot("harpoon-"+p+"-"+step+"-"+tick);
                        }
                        samples++;
                    }
                }
                paths++;
            }
        }
        // At a fixed throw frame, switch the accents, then switch them
        // back. No extra game frame may be consumed by either redraw.
        int toggled=0;
        foreach(string name in new[]{"Harpoon Antic","Harpoon Throw","Harpoon Dash","Harpoon Catch","Harpoon Catch Back"}){
            var c=Clip(knight,name);
            foreach(int dir in new[]{-1,1})foreach(bool air in new[]{false,true})foreach(bool on in new[]{false,true}){
                live.Draw(sprite,mr,null,-1,0f); live.Dynamics=on;
                var prior=Clip(knight,"Sprint");
                var speed=new Vector2(17f*dir,0f);
                Set(prior,0,dir>0);
                Check(live.Draw(sprite,mr,prior,0,0f,false,null,false,speed,dir,1f/60f),"sprint seed");
                for(int i=0;i<c.frames.Length;i++){
                    Set(c,i,dir>0);
                    uint firstHash=0;
                    for(int pass=0;pass<3;pass++){
                        live.Dynamics=pass==1?!on:on;
                        Check(live.Draw(sprite,mr,c,i,.35f,air,null,false,speed,dir,pass==0?1f/60f:0f),"toggle "+name);
                        uint hash=Sample608(null,null);
                        if(pass==0)firstHash=hash;
                        if(pass==2)Check(hash==firstHash,"F8 changed held pose "+name);
                        var ends=Endpoints610();
                        if(requireForward){
                            Check(mesh608[ends[0]].x*dir*64f>Pivot608(pose,22).x&&
                                mesh608[ends[1]].x*dir*64f>Pivot608(pose,38).x,"backwards after toggle "+name);
                        }
                    }
                    toggled++;
                }
            }
        }
        Note("Harpoon sprint entries and frozen toggles "+toggled);
        live.Draw(sprite,mr,null,-1,0f);live.Dynamics=true;
        maps608.Clear();flowMap.Clear();
        Check(Title,"left title during clawline checks");
        Note("Harpoon "+paths+" paths, "+samples+" samples, "+held+" holds");
    }
}
