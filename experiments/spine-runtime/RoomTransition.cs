// The room transition can stop HeroAnimationController before the actor
// disappears. Only draw a frame identified on the *visible player sprite*.
// Never latch a cross-scene pose by time, or claim a cutscene renderer.
using System;
using System.Collections.Generic;
using UnityEngine;
using Lappland.Live;

public sealed partial class LapplandMotionLive {
    sealed class GateFrame {
        internal string name;
        internal bool bare;
        internal Slot[] track;
        internal int index;
    }
    readonly Dictionary<string,GateFrame> gate=new Dictionary<string,GateFrame>(StringComparer.OrdinalIgnoreCase);
    readonly Dictionary<string,GateFrame> gateBare=new Dictionary<string,GateFrame>(StringComparer.OrdinalIgnoreCase);
    static int Priority(string name){
        switch(name){
            case "Run":case "Walk":case "Sprint":case "Idle":case "Fall":case "Airborne":return 4;
            case "Double Jump":case "Turn":case "Walljump":case "Wall Slide":case "Land":case "Dash":return 3;
            case "Sprint Air":case "Air Dash":case "Run To Idle":case "Idle To Run":case "Walk To Idle":return 2;
            default:return 1;
        }
    }
    tk2dSprite crossingActor;
    bool across;
    Vector3 paintedScale;
    void IndexGate(Dictionary<string,Slot[]> library,bool bare){
        var map=bare?gateBare:gate;
        foreach(var entry in library){
            for(int i=0;i<entry.Value.Length;i++){
                var s=entry.Value[i];
                if(s.anonymous>=0||String.IsNullOrEmpty(s.native))continue;
                // Run and Run Q (among others) share source IDs. Prefer
                // the primary loop when the game has detached its clock;
                // keep cloakless and dressed libraries strictly separate.
                var item=new GateFrame{name=entry.Key,bare=bare,track=entry.Value,index=i};
                if(!map.ContainsKey(s.name))map[s.name]=item;
                GateFrame old;
                if(!map.TryGetValue(s.native,out old)||Priority(old.name)<Priority(item.name))map[s.native]=item;
            }
        }
    }
    bool SourceVisible(tk2dSprite sprite,MeshRenderer mesh){
        return Ready&&!muted&&sprite&&mesh&&mesh.enabled&&mesh.gameObject.activeInHierarchy&&
            (!mesh.forceRenderingOff||(shown&&hidden==mesh));
    }
    static float Facing(tk2dSprite sprite){
        return sprite.transform.localToWorldMatrix.m00*sprite.scale.x>0?-1f:1f;
    }
    // During a roar a visible hero can be held on a single tk2d cell.
    // Only reuse a cell actually owned by that combat clip, never a past
    // pose, a hidden hero or an unrelated cutscene actor.
    bool HeldStance(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimator animator){
        var c=animator?animator.CurrentClip:null;
        if(c==null||c.frames==null||!ArmedRest.Matches(c.name))return false;
        for(int i=0;i<c.frames.Length;i++){
            var f=c.frames[i];
            if(f!=null&&f.spriteId==sprite.spriteId&&f.spriteCollection==sprite.Collection)
                return Draw(sprite,mesh,c,i,0f,false,null,false,Vector2.zero,Facing(sprite),0f);
        }
        return false;
    }
    // Also exercised by the isolated tests with a real tk2d animator.
    public bool Present(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimator animator,bool inAir,
                        HeroController.ConfigGroup config,bool rage,bool transition,bool running){
        bool bridge=transition||(across&&crossingActor==sprite);
        across=transition;
        crossingActor=transition?sprite:null;
        if(!SourceVisible(sprite,mesh))return Fallback();
        if(!running){
            // The first suspended rest frame may be the last frame of an
            // earlier door handoff. Prefer its visible, verified address.
            if(HeldStance(sprite,mesh,animator))return true;
            if(!bridge)return Fallback();
        }
        // A normal exit can still be sprinting, turning, attacking, or in
        // the air. Let the actual animator advance until it stops drawing.
        if(!bridge)return Follow(sprite,mesh,animator,inAir,config,rage);
        var clip=animator?animator.CurrentClip:null;
        var data=sprite.Collection;
        if(!data||data.spriteDefinitions==null||sprite.spriteId<0||sprite.spriteId>=data.spriteDefinitions.Length)return Fallback();
        var visible=data.spriteDefinitions[sprite.spriteId];
        if(visible==null||String.IsNullOrEmpty(visible.name))return Fallback();
        bool synced=false;
        if(clip!=null&&clip.frames!=null&&clip.frames.Length>0){
            int k=animator.CurrentFrame;
            if(k==clip.frames.Length&&clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.Once)k--;
            if(k>=0&&k<clip.frames.Length){
                var f=clip.frames[k];
                synced=f!=null&&f.spriteId==sprite.spriteId&&f.spriteCollection==data;
            }
        }
        if(synced&&Follow(sprite,mesh,animator,inAir,config,rage))return true;
        if(!SourceVisible(sprite,mesh))return Fallback();
        var source=mesh.sharedMaterial;
        if(!source||!source.HasProperty(main))return Fallback();
        // An animator can be paused, removed or one frame ahead of the
        // collection during Stitchwork's RestoreAll -> Apply. If the current
        // sprite is still the one being drawn, retain that exact subframe.
        if(!synced&&shown&&hidden==mesh&&last!=null&&last.Matches(visible.name)&&
           layer&&layer.transform.parent==sprite.transform&&paintedScale==sprite.scale&&uploaded!=null){
            Tint(uploaded,sprite.VertexColor,false);
            return BindLayer(mesh,source,bank.atlas);
        }
        GateFrame frame;
        var map=data.name=="Knight"?gate:data.name=="Hornet Cloakless Cln"?gateBare:null;
        if(map!=null&&map.TryGetValue(visible.name,out frame)){
            var cell=frame.track[frame.index];
            return DrawCell(sprite,mesh,frame.name,frame.track,frame.bare,cell,frame.index,0,0f,inAir,Vector2.zero,Facing(sprite),0f);
        }
        // Door clips are drawn from our shared pages, not from the rig.
        // If they have already been rebound, show that existing renderer.
        tk2dSpriteDefinition page;
        if(scenes!=null&&scenes.Resolve(data,visible,clip==null?null:clip.name,out page))
            return ShowPage(sprite,mesh,source,page);
        return Fallback();
    }
    readonly Vector3[] gateQuad=new Vector3[4];
    readonly Color32[] gateTint=new Color32[4];
    static readonly int[] mirrorQuad={0,1,3,2,0,3};
    bool ShowPage(tk2dSprite sprite,MeshRenderer mesh,Material source,tk2dSpriteDefinition page){
        if(!page.material||!page.material.mainTexture)return Fallback();
        if(shown&&hidden!=mesh)Hide();
        Attach(sprite);
        last=null;phase=-2;channel=-1;uploaded=null;motionVersion=-1;
        bank.motion.Reset();
        var scale=sprite.scale;
        for(int j=0;j<4;j++){
            var p=page.positions[j];
            gateQuad[j]=new Vector3(scale.x*p.x,scale.y*p.y,p.z);
            gateTint[j]=sprite.VertexColor;
        }
        geometry.Clear(false);
        geometry.vertices=gateQuad;geometry.uv=page.uvs;geometry.normals=page.normals;
        geometry.colors32=gateTint;
        geometry.triangles=scale.x*scale.y<0?mirrorQuad:page.indices;
        return BindLayer(mesh,source,page.material.mainTexture);
    }
}
