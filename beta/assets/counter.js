/* Visit counter: Google Analytics 4 (measurement ID G-P2WE00MSND).
   Loads only on the public hosts, never on a local copy; Google signals and ad personalisation are off. */
(()=>{const ID='G-P2WE00MSND',H=location.hostname;
 if(!/(^|\.)indigenouscinemaatlas\.org$/.test(H)&&H!=='jwilliamkennedy.github.io')return;
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);
 window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};
 gtag('js',new Date());gtag('config',ID,{allow_google_signals:false,allow_ad_personalization_signals:false});})();
