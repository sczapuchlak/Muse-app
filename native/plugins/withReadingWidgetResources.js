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
    // The extension target has no Resources phase of its own, so addResourceFile silently put the fonts in the
    // app's phase and the widget fell back to the system font. Give the extension its own phase and add them there.
    const hasResources=(target[1].buildPhases??[]).some(p=>project.hash.project.objects.PBXResourcesBuildPhase?.[p.value]);
    if(!hasResources)project.addBuildPhase([],'PBXResourcesBuildPhase','Resources',target[0]);
    const phase=(target[1].buildPhases??[]).map(p=>p.value).find(id=>project.hash.project.objects.PBXResourcesBuildPhase?.[id]);
    if(!phase)throw Error('Muse Reading could not create the widget Resources phase.');
    const resources=project.hash.project.objects.PBXResourcesBuildPhase[phase];
    for(const name of names){
      fs.copyFileSync(path.join(config.modRequest.projectRoot,'assets','fonts',name),path.join(dir,name));
      const resource=`ExpoWidgetsTarget/fonts/${name}`;
      const ref=project.generateUuid(),build=project.generateUuid();
      project.hash.project.objects.PBXFileReference[ref]={isa:'PBXFileReference',lastKnownFileType:'file',name:`"${name}"`,path:`"${resource}"`,sourceTree:'"<group>"'};
      project.hash.project.objects.PBXFileReference[`${ref}_comment`]=name;
      project.hash.project.objects.PBXBuildFile[build]={isa:'PBXBuildFile',fileRef:ref,fileRef_comment:name};
      project.hash.project.objects.PBXBuildFile[`${build}_comment`]=`${name} in Resources`;
      resources.files=(resources.files??[]).filter(f=>!String(f.comment).startsWith(`${name} in`));
      resources.files.push({value:build,comment:`${name} in Resources`});
    }
    const file=path.join(root,'ExpoWidgetsTarget','Info.plist');
    const info=plist.parse(fs.readFileSync(file,'utf8'));
    info.UIAppFonts=names;
    fs.writeFileSync(file,plist.build(info));
    return config;
  });
};
