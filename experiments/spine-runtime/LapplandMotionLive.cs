using System;
using System.IO;
using System.Collections.Generic;
using System.Reflection;
using BepInEx;
using UnityEngine;
using UnityEngine.InputSystem;
using Lappland.Live;

[BepInPlugin("local.lappland.motionlive","Lappland Motion Live","0.6.4")]
[BepInDependency("Stitchwork")]
[DefaultExecutionOrder(31580)]
public sealed class LapplandMotionLive : BaseUnityPlugin {
    SkeletonBank bank;
    readonly AttackSelector attacks=new AttackSelector();
    ReachScale lastReach;
    int seenCrests;
    Func<IReadOnlyList<string>> paths;
    IReadOnlyList<string> previous;
    bool eligible,failed,muted,shown,announced;
    int main;
    Mesh geometry;
    MeshRenderer layer,hidden;
    MaterialPropertyBlock properties;
    tk2dSprite heroSprite;
    HeroController hero;
    MeshRenderer heroMesh;
    Slot last;
    int phase=-2,channel=-1;
    static readonly string[] Crests={"","Hunter","Wanderer","Beast","Shaman","Beast (rage)","Architect","Witch","Seafarer","","","","Reaper"};
    Segment uploaded;
    Vector3 lastScale;
    Color32 lastTint;
    float lastTime=-1;
    public static LapplandMotionLive Instance {get;private set;}
    public MeshRenderer LiveLayer {get{return layer;}}
    public int ReturnPhase {get{return phase;}}
    public bool Ready {get{return bank!=null&&bank.atlas&&eligible&&!failed;}}
    public bool LiveEnabled {
        get{return !muted;}
        set{muted=!value;if(muted)Hide();}
    }
    void Awake(){
        Instance=this;
        try{
            main=Shader.PropertyToID("_MainTex");
            properties=new MaterialPropertyBlock();
            var t=Type.GetType("Stitchwork.Packs.PackManager, Stitchwork",true);
            paths=(Func<IReadOnlyList<string>>)Delegate.CreateDelegate(typeof(Func<IReadOnlyList<string>>),
                t.GetProperty("ActivePackPaths",BindingFlags.Public|BindingFlags.Static).GetGetMethod());
            Logger.LogInfo("Default outfit, eight live crests ready. F8 toggles the live layer.");
        }catch(Exception e){Fail(e);}
    }
    void Select(){
        var active=paths();
        if(object.ReferenceEquals(previous,active))return;
        previous=active;
        Hide();
        eligible=false;
        int ours=0;
        if(active==null)return;
        for(int i=0;i<active.Count;i++){
            string p=active[i].TrimEnd('/','\\');
            if(!p.EndsWith("Stitchwork",StringComparison.OrdinalIgnoreCase))continue;
            string slug=Path.GetFileName(Path.GetDirectoryName(p));
            if(slug!="Lappland_ElegantOmen"&&slug!="Lappland_Default")continue;
            ours++;eligible=slug=="Lappland_Default";
        }
        eligible=eligible&&ours==1;
        if(eligible&&bank==null){
            bank=new SkeletonBank();
            bank.Read();
            Logger.LogInfo("Motion bank ready: "+bank.clips.Count+" movement + "+bank.hunter.Count+" Hunter + "+bank.wanderer.Count+" Wanderer + "+bank.ExtraCount+" Beast/Shaman + "+bank.WeaponCount+" Architect/Witch/Seafarer + "+bank.ReaperCount+" Reaper / "+bank.frameCount+" frames / "+(bank.bones.Length-1)+" bones");
        }
    }
    void Hide(){
        if(layer)layer.enabled=false;
        if(shown&&hidden)hidden.forceRenderingOff=false;
        shown=false;hidden=null;last=null;phase=-2;channel=-1;
    }
    void Release(){
        Hide();
        if(layer)Destroy(layer.gameObject);
        if(geometry)Destroy(geometry);
        if(bank!=null&&bank.atlas)Destroy(bank.atlas);
        layer=null;geometry=null;bank=null;uploaded=null;previous=null;
        hero=null;heroSprite=null;heroMesh=null;attacks.Clear();seenCrests=0;
    }
    void Fail(Exception error){
        failed=true;
        Release();
        Logger.LogError("Keeping the installed sprite pack. "+error);
    }
    void OnDisable(){Release();}
    void OnDestroy(){Release();if(Instance==this)Instance=null;}
    bool Fallback(){Hide();return false;}

    void Attach(tk2dSprite sprite){
        if(layer&&layer.transform.parent==sprite.transform)return;
        Hide();
        if(layer)Destroy(layer.gameObject);
        if(!geometry){
            geometry=new Mesh();
            geometry.name="Lappland skeletal pose";geometry.MarkDynamic();
            geometry.hideFlags=HideFlags.HideAndDontSave;
        }
        var obj=new GameObject("Lappland live rig");
        obj.hideFlags=HideFlags.HideAndDontSave;
        obj.transform.SetParent(sprite.transform,false);
        obj.layer=sprite.gameObject.layer;
        var filter=obj.AddComponent<MeshFilter>();
        filter.sharedMesh=geometry;
        layer=obj.AddComponent<MeshRenderer>();
        layer.enabled=false;
        layer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        layer.receiveShadows=false;
        uploaded=null;
    }
    static bool Sprint(string clip) {
        return clip=="Sprint Air"||clip=="Sprint Air Loop"||clip=="Sprint Air Short"||
            clip=="Air Dash"||clip=="Shuttlecock";
    }
    void Paint(Slot cell,Segment next,float t,Vector3 scale,Color32 tint,ReachScale reach) {
        bool reset=uploaded!=next;
        bool change=lastScale!=scale;
        int n=next.uv.Length;
        if(reset||t!=lastTime||change||!reach.Same(lastReach)){
            next.Skin(t,bank.parents,bank.bones,bank.positions,scale.x,scale.y);
            if(next.reaper!=null)next.reaper.Apply(bank.positions,t,scale.x,scale.y,cell.guide.Goal(cell,t,reach));
            if(next.blade!=null)next.blade.Apply(bank.positions,t,scale.x,scale.y,reach);
            if(next.spin!=null)next.spin.Apply(bank.positions,t,scale.x,scale.y,reach,bank.bones[0]);
            if(reset)geometry.Clear(false);
            geometry.SetVertices(bank.positions,0,n);
            if(reset){
                geometry.SetUVs(0,next.uv);
                geometry.SetNormals(bank.normals,0,n);
            }
            if(reset||change)geometry.SetTriangles(scale.x*scale.y<0f?next.flipped:next.indices,0,false);
            geometry.bounds=new Bounds(Vector3.zero,new Vector3(16f,16f,1f));
        }
        if(reset||tint.r!=lastTint.r||tint.g!=lastTint.g||tint.b!=lastTint.b||tint.a!=lastTint.a){
            for(int i=0;i<n;i++){
                Color32 c=next.ink[i];
                bank.colors[i]=new Color32((byte)(tint.r*c.r/255),(byte)(tint.g*c.g/255),
                    (byte)(tint.b*c.b/255),(byte)(tint.a*c.a/255));
            }
            geometry.SetColors(bank.colors,0,n);
        }
        lastReach=reach;lastScale=scale;lastTint=tint;lastTime=t;uploaded=next;
    }
    // Also used by the isolated title-scene tests. No gameplay writes.
    public bool Draw(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimationClip clip,int i,float t,bool airborne=false,HeroController.ConfigGroup equipped=null,bool rage=false) {
        if(!Ready||muted||!sprite||!mesh||!mesh.enabled||!mesh.gameObject.activeInHierarchy||
           (!shown&&mesh.forceRenderingOff)||clip==null||clip.name==null||clip.frames==null||
           i<0||i>=clip.frames.Length||!(t>=0&&t<=1))return Fallback();
        Slot[] track;
        int crest=0;
        if(!bank.clips.TryGetValue(clip.name,out track)){
            crest=attacks.Identify(equipped,rage);
            if(crest==0||!bank.Find(attacks.TrackGroup(clip.name),clip.name,out track))return Fallback();
        }
        if(track.Length!=clip.frames.Length)return Fallback();
        var f=clip.frames[i];var def=sprite.CurrentSprite;
        var cell=track[i];
        if(f==null||def==null||sprite.spriteId!=f.spriteId||sprite.Collection!=f.spriteCollection)return Fallback();
        if(cell.anonymous>=0){
            // Five blank definitions in the seven-slot Witch retaliation.
            // Never intercept an unrelated unnamed sprite, even by ID.
            if(crest!=7||clip.name!="Revenge Slash"||f.spriteId!=cell.anonymous||
               !String.IsNullOrEmpty(def.name)||sprite.Collection.spriteCollectionName!="Hornet CrestWeapon Whip Cln")
                return Fallback();
        }else if(!String.Equals(def.name,cell.name,StringComparison.OrdinalIgnoreCase))return Fallback();
        var mat=mesh.sharedMaterial;
        if(!mat||!mat.HasProperty(main))return Fallback();
        if(shown&&hidden!=mesh)Hide();
        Attach(sprite);
        if(last!=cell){
            // Only a held Air may enter the landing variants. Interrupted
            // casts and ground startups must not inherit a stale hand pose.
            if(crest==4&&clip.name=="BindCharge Air"){
                channel=i==3?2:(i>=4&&i<7?i-4:-1);
            }else if(crest!=4||clip.name!="BindCharge Ground Land"||i>=3)channel=-1;
            if(crest!=0)phase=-2;
            else if(Sprint(clip.name))phase=-1;
            else if(phase>=-1&&phase<2&&cell.variants[phase+2]!=null)phase++;
            else phase=-2;
            last=cell;
        }
        int variant=channel>=0&&cell.variants[channel+1]!=null?channel+1:phase<0?0:phase+1;
        Segment seg=airborne&&cell.variants[4]!=null?cell.variants[4]:cell.variants[variant];
        var reach=cell.route==Strike.None?new ReachScale():attacks.Measure(cell,hero&&heroSprite==sprite);
        Paint(cell,seg,t,sprite.scale,sprite.VertexColor,reach);
        if(crest!=0&&(seenCrests&(1<<crest))==0){
            seenCrests|=1<<crest;
            Logger.LogInfo("Attack rig active: "+Crests[crest]+" / "+clip.name+" / "+cell.route);
        }
        layer.gameObject.layer=mesh.gameObject.layer;
        if(layer.sharedMaterial!=mat)layer.sharedMaterial=mat;
        layer.sortingLayerID=mesh.sortingLayerID;
        layer.sortingOrder=mesh.sortingOrder;
        // Honor the current damage flash, desaturation and fades. Never write
        // to the source property block or replace its texture reference.
        mesh.GetPropertyBlock(properties);
        properties.SetTexture(main,bank.atlas);
        layer.SetPropertyBlock(properties);
        hidden=mesh;shown=true;
        mesh.forceRenderingOff=true;
        layer.enabled=true;
        return true;
    }
    static int ClockIndex(tk2dSpriteAnimationClip clip,int tick){
        int n=clip.frames.Length;
        if(clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.Loop)return tick%n;
        if(clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.LoopSection&&tick>=n&&clip.loopStart>=0&&clip.loopStart<n)
            return clip.loopStart+(tick-clip.loopStart)%(n-clip.loopStart);
        return tick;
    }
    public bool Follow(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimator animator,bool airborne=false,HeroController.ConfigGroup equipped=null,bool rage=false){
        if(!animator||animator.CurrentClip==null)return Fallback();
        var clip=animator.CurrentClip;
        if(clip.frames==null||clip.frames.Length==0)return Fallback();
        float fps=animator.ClipFps>0f?animator.ClipFps:clip.fps;
        float raw=animator.ClipTimeSeconds*fps;
        if(!(raw>=0f)||float.IsInfinity(raw))return Fallback();
        int i=animator.CurrentFrame;
        if(i==clip.frames.Length&&clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.Once)
            return Draw(sprite,mesh,clip,i-1,0,airborne,equipped,rage);
        // The public clock divides and multiplies by FPS. If the round trip
        // crossed a boundary, trust the actual tk2d cell for the side of it.
        int tick=(int)raw;
        float t=raw-tick;
        if(ClockIndex(clip,tick)!=i)t=t>.5f?0f:1f;
        return Draw(sprite,mesh,clip,i,t,airborne,equipped,rage);
    }
    void LateUpdate(){
        if(failed)return;
        try{
            Select();
            if(eligible&&Keyboard.current!=null&&Keyboard.current.f8Key.wasPressedThisFrame){
                LiveEnabled=!LiveEnabled;
                Logger.LogInfo(muted?"Live rig off, original pack active":"Live rig on");
            }
            var h=HeroController.UnsafeInstance;
            if(!Ready||muted||!h||!h.isActiveAndEnabled||!h.AnimCtrl||h.cState==null||
               h.cState.dead||h.cState.hazardDeath||h.cState.hazardRespawning||h.cState.transitioning||h.cState.swimming){
                Hide();return;
            }
            if(hero!=h||!heroSprite||!heroMesh){
                Hide();hero=h;heroSprite=h.GetComponent<tk2dSprite>();heroMesh=h.GetComponent<MeshRenderer>();
            }
            var c=h.cState;
            bool inAir=!c.onGround&&!c.wallSliding&&!c.wallClinging&&!c.wallScrambling;
            if(Follow(heroSprite,heroMesh,h.AnimCtrl.animator,inAir,h.CurrentConfigGroup,h.WarriorState.IsInRageMode)&&!announced){
                announced=true;Logger.LogInfo("Live rig active on "+heroSprite.CurrentSprite.name);
            }
        }catch(Exception error){Fail(error);}
    }
}
