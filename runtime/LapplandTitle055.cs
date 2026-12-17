using System;
using System.IO;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using UnityEngine.SceneManagement;
using BepInEx;

// Local title artwork only. Keep the original renderer as the game's fade,
// language and layout target. The new sprites share its parent transform,
// sorting layer and camera. No menu button, background or input hooks.
[BepInPlugin("local.lappland.title","Lappland Title","0.5.5")]
[BepInDependency("Stitchwork")]
[DefaultExecutionOrder(31200)]
public sealed class LapplandTitle : BaseUnityPlugin {
    const float Ppu=54.5f;
    const float Baseline=-3.21f;
    const int Cols=5, Rows=8, Width=320, Height=448, Count=Cols*Rows;
    Func<IReadOnlyList<string>> paths;
    string folder, outfit;
    bool title, fault, ownsHide;
    int sceneId;
    SpriteRenderer native, mark, actor;
    Sprite word;
    Sprite[] frames;
    Texture2D typeSheet, actorSheet;
    float elapsed;
    int previous=-1;

    void Awake(){
        try{
            var api=Type.GetType("Stitchwork.Packs.PackManager, Stitchwork",true);
            paths=(Func<IReadOnlyList<string>>)Delegate.CreateDelegate(typeof(Func<IReadOnlyList<string>>),
                api.GetProperty("ActivePackPaths",BindingFlags.Static|BindingFlags.Public).GetGetMethod());
            folder=Path.GetDirectoryName(Info.Location);
            Logger.LogInfo("Title ready for Menu_Title");
        }catch(Exception e){Fail(e);}
    }
    void OnEnable(){
        SceneManager.activeSceneChanged+=Changed;
        Changed(default(Scene),SceneManager.GetActiveScene());
    }
    void OnDisable(){
        SceneManager.activeSceneChanged-=Changed;
        title=false; Clear();
    }
    void Changed(Scene former, Scene next){
        Clear();
        title=next.IsValid()&&next.name=="Menu_Title";
        sceneId=next.handle;
        fault=false;
    }
    void Fail(Exception e){
        fault=true; Clear();
        Logger.LogWarning("Using native logo: "+e.GetType().Name+" "+e.Message);
    }
    void Clear(){
        // Hide synchronously: Destroy is deferred until the end of the frame.
        if(mark){mark.enabled=false;Destroy(mark.gameObject);}
        if(actor){actor.enabled=false;Destroy(actor.gameObject);}
        if(ownsHide&&native)native.forceRenderingOff=false;
        ownsHide=false;
        if(word)Destroy(word);
        if(frames!=null)foreach(var f in frames)if(f)Destroy(f);
        if(typeSheet)Destroy(typeSheet);
        if(actorSheet)Destroy(actorSheet);
        typeSheet=actorSheet=null;
        native=actor=mark=null;word=null;frames=null;outfit=null;
        elapsed=0;previous=-1;
    }
    string Selected(){
        var active=paths();string result=null;
        if(active==null)return null;
        const StringComparison mode=StringComparison.OrdinalIgnoreCase;
        for(int i=0;i<active.Count;i++){
            var p=active[i];if(String.IsNullOrEmpty(p))continue;
            if(p[p.Length-1]=='/'||p[p.Length-1]=='\\')p=p.TrimEnd('/','\\');
            bool baseSkin=p.EndsWith(@"\Lappland_Default\Stitchwork",mode)||p.EndsWith("/Lappland_Default/Stitchwork",mode);
            bool boc=p.EndsWith(@"\Lappland_ElegantOmen\Stitchwork",mode)||p.EndsWith("/Lappland_ElegantOmen/Stitchwork",mode);
            if(!baseSkin&&!boc)continue;
            if(result!=null)return null;
            result=baseSkin?"base":"boc";
        }
        return result;
    }
    static int Big(byte[] b,int i){return b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3];}
    Texture2D Sheet(string leaf,int width,int height){
        string path=Path.Combine(folder,leaf+".png");
        if(new FileInfo(path).Length>12582912)throw new InvalidDataException(leaf+" size");
        byte[] data=File.ReadAllBytes(path);
        if(data.Length<32||data[0]!=137||data[1]!=80||data[2]!=78||data[3]!=71||
           Big(data,16)!=width||Big(data,20)!=height)throw new InvalidDataException(leaf+" header");
        var texture=new Texture2D(2,2,TextureFormat.RGBA32,true,false);
        try{
            texture.name="LapplandTitle_"+leaf;
            texture.hideFlags=HideFlags.HideAndDontSave;
            if(!ImageConversion.LoadImage(texture,data,true)||texture.width!=width||texture.height!=height)
                throw new InvalidDataException(leaf+" texture");
            texture.wrapMode=TextureWrapMode.Clamp;
            texture.filterMode=FilterMode.Trilinear;
            return texture;
        }catch{Destroy(texture);throw;}
    }
    static Sprite Cut(Texture2D t,Rect rect,Vector2 pivot,float units,string name){
        var sp=Sprite.Create(t,rect,pivot,units,0,SpriteMeshType.FullRect);
        sp.name="LapplandTitle_"+name;
        sp.hideFlags=HideFlags.HideAndDontSave;
        return sp;
    }
    SpriteRenderer Child(string label,Vector3 offset,Sprite sprite){
        var go=new GameObject("Lappland "+label);
        go.layer=native.gameObject.layer;
        go.transform.SetParent(native.transform,false);
        go.transform.localPosition=offset;
        var r=go.AddComponent<SpriteRenderer>();
        r.enabled=false;
        r.sharedMaterial=native.sharedMaterial;
        r.sprite=sprite;
        return r;
    }
    void Install(SpriteRenderer source,string skin){
        native=source;outfit=skin;
        typeSheet=Sheet("Wordmark",2176,1088);
        actorSheet=Sheet(skin,Width*Cols,Height*Rows);
        word=Cut(typeSheet,new Rect(0,0,2176,1088),new Vector2(.5f,96f/544f),Ppu*2,"Letters");
        frames=new Sprite[Count];
        for(int i=0;i<Count;i++){
            var rect=new Rect(i%Cols*Width,(Rows-1-i/Cols)*Height,Width,Height);
            frames[i]=Cut(actorSheet,rect,new Vector2(.5f,(Height-300f)/Height),Ppu,skin+"_"+i);
        }
        mark=Child("Wordmark",new Vector3(0,Baseline,0),word);
        actor=Child("Seated",new Vector3(451f/Ppu,Baseline+214f/Ppu,-.005f),frames[0]);
        // Leave the original intact if any artwork failed to load.
        ownsHide=true;
        native.forceRenderingOff=true;
        Logger.LogInfo("Lettering and seated actor: "+skin+" / "+Count+" frames");
    }
    void LateUpdate(){
        if(!title||fault||paths==null)return;
        try{
            var ui=UIManager.instance;
            var target=ui?ui.gameTitle:null;
            if(!target&&outfit==null)return;
            string skin=Selected();
            if(outfit!=null&&(native!=target||skin!=outfit||!native||!mark||!actor))Clear();
            if(skin==null||!target||target.gameObject.scene.handle!=sceneId||!target.gameObject.activeInHierarchy)return;
            if(!native){
                if(!target.enabled||!target.sprite||target.forceRenderingOff||!target.sharedMaterial)return;
                Install(target,skin);
            }
            if(!native.forceRenderingOff)native.forceRenderingOff=true;
            bool visible=native.enabled&&native.sprite&&native.color.a>0;
            if(visible){
                elapsed=(elapsed+Mathf.Min(Time.unscaledDeltaTime,.12f))%(Count/15f);
                int index=Mathf.Min(Count-1,(int)(elapsed*15f));
                if(previous!=index){actor.sprite=frames[index];previous=index;}
                // The world camera adds bloom to pure white. Protect white hair detail
                // without dimming the lettering or changing the game's fade values.
                Color colour=native.color;
                if(mark.color!=colour)mark.color=colour;
                Color fur=new Color(colour.r*.915f,colour.g*.92f,colour.b*.936f,colour.a);
                if(actor.color!=fur)actor.color=fur;
                if(mark.sortingLayerID!=native.sortingLayerID||mark.sortingOrder!=native.sortingOrder||actor.sortingOrder!=native.sortingOrder+1){
                    mark.sortingLayerID=actor.sortingLayerID=native.sortingLayerID;
                    mark.sortingOrder=native.sortingOrder;
                    actor.sortingOrder=native.sortingOrder+1;
                }
            }
            if(mark.enabled!=visible)mark.enabled=visible;
            if(actor.enabled!=visible)actor.enabled=visible;
        }catch(Exception e){Fail(e);}
    }
}
