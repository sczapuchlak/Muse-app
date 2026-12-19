const {withXcodeProject}=require('expo/config-plugins');
const fs=require('node:fs');
const path=require('node:path');
const plist=require('@expo/plist').default;

/** Bundle the exact Muse editorial families into the extension as well as the main app. */
module.exports=function withReadingWidgetResources(config){
  return withXcodeProject(config,config=>{
    const project=config.modResults;
    const target=Object.entries(project.pbxNativeTargetSection()).find(([key,value])=>!key.endsWith('_comment') && value.name?.replaceAll('"','')==='ExpoWidgetsTarget');
    if(!target)throw Error('Muse Reading requires the ExpoWidgetsTarget extension.');
    const root=config.modRequest.platformProjectRoot;
    const names=['MuseFrauncesEditorial.ttf','MuseFrauncesNumeral.ttf','MuseFrauncesSemibold.ttf','MuseFrauncesBold.ttf','MuseJakartaRegular.ttf','MuseJakartaMedium.ttf','MuseJakartaSemibold.ttf','MuseJakartaBold.ttf'];
    const dir=path.join(root,'ExpoWidgetsTarget','fonts');fs.mkdirSync(dir,{recursive:true});
    for(const name of names){
      fs.copyFileSync(path.join(config.modRequest.projectRoot,'assets','fonts',name),path.join(dir,name));
      const resource=`ExpoWidgetsTarget/fonts/${name}`;
      if(!project.hasFile(resource))project.addResourceFile(resource,{target:target[0]});
    }
    const file=path.join(root,'ExpoWidgetsTarget','Info.plist');
    const info=plist.parse(fs.readFileSync(file,'utf8'));
    info.UIAppFonts=names;
    fs.writeFileSync(file,plist.build(info));
    return config;
  });
};
