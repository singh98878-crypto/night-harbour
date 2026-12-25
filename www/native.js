/* Android build: no ads, no platform SDK. Saves stay on the device. */
(function(){
 const off=()=>{};
 window.bridge={EVENT_NAME:{},initialize:()=>Promise.resolve(),
  platform:{on:off,sendMessage:off,isAudioEnabled:true},
  advertisement:{on:off,isRewardedSupported:false,isInterstitialSupported:false},
  storage:{set:(k,v)=>{try{localStorage.setItem(k[0],v[0])}catch(e){}return Promise.resolve()},
   get:k=>{let v=null;try{v=localStorage.getItem(k[0])}catch(e){}return Promise.resolve([v])}}};
 window.MIN_LOAD=1800;
 /* Android back button: pause, then menu, then leave the app */
 const app=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
 window.goBack=()=>{if(screen==='game'){if(card){save.seen[card]=1;card=null}else if(!paused)paused=true;else screen='menu'}
  else if(screen!=='menu')screen='menu';else if(app)app.exitApp()};
 if(app)app.addListener('backButton',()=>window.goBack());
})();
