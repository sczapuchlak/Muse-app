"""Reproduce Production 464d6e77 typography from its cached next/font subsets.
Requires fonttools+brotli (build-time only). No network or application writes.
"""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger
import json
import sys
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'native/assets/fonts'
fonts=[]
for p in (ROOT/'.next/static/media').glob('*.woff2'):
    f=TTFont(p)
    if 'fvar' in f: fonts.append((p,f['name'].getDebugName(1),f['name'].getDebugName(2)))
roles=[('MuseFrauncesTileValue','Fraunces','Regular',560,28),('MuseFrauncesDisplay','Fraunces','Italic',380,35.2),('MuseFrauncesQuote','Fraunces','Italic',360,16),('MuseFrauncesEditorial','Fraunces','Regular',460,19),('MuseFrauncesReading','Fraunces','Regular',400,16),('MuseFrauncesTitle','Fraunces','Regular',520,12),('MuseFrauncesNumeral','Fraunces','Regular',620,28),('MuseFrauncesSemibold','Fraunces','Regular',600,14.72),('MuseFrauncesBold','Fraunces','Regular',700,17.28),('MuseJakartaExtraBold','Plus Jakarta Sans','Regular',800,None),('MuseFrauncesSubheading','Fraunces','Italic',380,17.6),('MuseFrauncesStat','Fraunces','Regular',400,27.2),('MuseJakartaHeading','Plus Jakarta Sans','Regular',620,None),('MuseJakartaRegular','Plus Jakarta Sans','Regular',400,None),('MuseJakartaMedium','Plus Jakarta Sans','Regular',500,None),('MuseJakartaSemibold','Plus Jakarta Sans','Regular',600,None),('MuseJakartaBold','Plus Jakarta Sans','Regular',700,None)]
manifest={'productionCommit':'464d6e7734618e6c169894aa73c8bfec10cb8418','roles':[]}
OUT.mkdir(exist_ok=True)
if len(sys.argv)>1:
    requested=set(sys.argv[1:])
    roles=[role for role in roles if role[0] in requested]
    if len(roles)!=len(requested): raise ValueError('Unknown font role')
    if (OUT/'production-fonts.json').exists():
        manifest=json.loads((OUT/'production-fonts.json').read_text())
        manifest['roles']=[role for role in manifest['roles'] if role['family'] not in requested]
for name,family,style,weight,opsz in roles:
    sources=[p for p,f,s in fonts if f==family and s==style]
    if not sources: raise ValueError('Missing Production font cache: '+family+' '+style)
    with TemporaryDirectory() as temporary:
        parts=[]
        for index,p in enumerate(sources):
            font=TTFont(p);axes={'wght':weight}
            if family=='Fraunces': axes.update({'SOFT':100,'WONK':0,'opsz':opsz})
            font=instantiateVariableFont(font,axes,inplace=True);font.flavor=None
            path=Path(temporary)/f'{index}.ttf';font.save(path);parts.append(str(path))
        merged=Merger().merge(parts)
        for nameId in [1,2,3,4,6,16,17]:
            merged['name'].removeNames(nameID=nameId)
            value='Regular' if nameId in [2,17] else name
            merged['name'].setName(value,nameId,3,1,0x409)
        merged['OS/2'].usWeightClass=weight
        merged.save(OUT/f'{name}.ttf')
        manifest['roles'].append({'family':name,'sourceFamily':family,'style':style,'weight':weight,'SOFT':100 if family=='Fraunces' else None,'WONK':0 if family=='Fraunces' else None,'opsz':opsz,'sources':[{'file':p.name,'sha256':sha256(p.read_bytes()).hexdigest()} for p in sources],'sha256':sha256((OUT/f'{name}.ttf').read_bytes()).hexdigest()})
(OUT/'production-fonts.json').write_text(json.dumps(manifest,indent=2)+'\n')
