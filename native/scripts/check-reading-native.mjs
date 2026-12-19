// Local code generation checks only; never invokes EAS Build or EAS Submit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(path.join(root,'package.json'));
const plist=require('@expo/plist').default;
const base=fs.mkdtempSync('/private/tmp/muse-reading-check-');
for(const [variant,env,ref,bundle] of [['development','staging','deazpeyomcwjplikbphl','life.hellomuse.app.dev'],['beta','production','ajjtlpwpvxirwsygnzlt','life.hellomuse.app']]){
 const dest=path.join(base,variant);fs.mkdirSync(dest);
 for(const name of ['app.json','app.config.js','package.json','eas.json'])fs.copyFileSync(path.join(root,name),path.join(dest,name));
 for(const name of ['assets','plugins'])fs.cpSync(path.join(root,name),path.join(dest,name),{recursive:true});
 fs.symlinkSync(path.join(root,'node_modules'),path.join(dest,'node_modules'),'dir');
 const result=spawnSync(path.join(root,'node_modules/.bin/expo'),['prebuild','--platform','ios','--no-install','--skip-dependency-update','react,react-native'],{cwd:dest,env:{...process.env,CI:'1',EXPO_NO_TELEMETRY:'1',APP_VARIANT:variant,EXPO_PUBLIC_MUSE_ENV:env,EXPO_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co`},encoding:'utf8'});
 fs.writeFileSync(path.join(dest,'prebuild.log'),`${result.stdout}\n${result.stderr}`);
 assert.equal(result.status,0,result.stderr);
 const ios=path.join(dest,'ios'),name=variant==='beta'?'Muse':'MuseDev';
 const read=(p)=>plist.parse(fs.readFileSync(p,'utf8'));
 const info=read(path.join(ios,name,'Info.plist'));
 assert.ok(info.NSHealthShareUsageDescription?.length);assert.ok(info.NSHealthUpdateUsageDescription?.length);
 assert.equal(info.NSSupportsLiveActivities,true);
 assert.equal(info.ExpoWidgetsAppGroupIdentifier,`group.${bundle}.reading`);
 const ent=read(path.join(ios,name,`${name}.entitlements`));
 assert.deepEqual(ent['com.apple.security.application-groups'],[`group.${bundle}.reading`]);
 const ext=path.join(ios,'ExpoWidgetsTarget');
 assert.deepEqual(read(path.join(ext,'ExpoWidgetsTarget.entitlements'))['com.apple.security.application-groups'],[`group.${bundle}.reading`]);
 assert.equal(read(path.join(ext,'Info.plist')).UIAppFonts.length,8);
 assert.match(fs.readFileSync(path.join(ext,'MuseReadingWidget.swift'),'utf8'),/supportedFamilies\(\[\.systemSmall, ?\.systemLarge\]\)/);
 const project=fs.readFileSync(path.join(ios,`${name}.xcodeproj`,'project.pbxproj'),'utf8');
 assert.ok(project.includes(`${bundle}.reading`));
 // The fonts must be in the EXTENSION's own Resources phase (the first device build had them only in the app's).
 const xp=require('xcode').project(path.join(ios,`${name}.xcodeproj`,'project.pbxproj'));xp.parseSync();
 const objs=xp.hash.project.objects,widget=Object.entries(objs.PBXNativeTarget).find(([k,v])=>!k.endsWith('_comment')&&String(v.name).replaceAll('"','')==='ExpoWidgetsTarget')[1];
 const phase=widget.buildPhases.map(p=>objs.PBXResourcesBuildPhase?.[p.value]).find(Boolean);
 assert.ok(phase,'widget extension has no Resources phase');
 const bundled=phase.files.map(f=>f.comment);
 for(const font of ['MuseFrauncesEditorial.ttf','MuseFrauncesNumeral.ttf','MuseFrauncesSemibold.ttf','MuseFrauncesBold.ttf','MuseJakartaRegular.ttf','MuseJakartaMedium.ttf','MuseJakartaSemibold.ttf','MuseJakartaBold.ttf']){assert.ok(bundled.includes(`${font} in Resources`),`${font} missing from the widget bundle`);assert.ok(fs.existsSync(path.join(ext,'fonts',font)));}
 console.log(`${variant}: extension, isolated App Group, Health descriptions, Live Activity support and fonts PASS`);
}
console.log(`Generated projects: ${base}`);
