// Extends app.json. Two installed apps from this one project (docs/MUSE_IOS_BUILDS.md):
//
//   APP_VARIANT=development → "Muse Dev", life.hellomuse.app.dev, scheme muse-dev, Staging data (expo-dev-client)
//   APP_VARIANT=beta        → "Muse",     life.hellomuse.app,     scheme muse,     Production data (TestFlight)
//
// The variant fixes the app's identity; EXPO_PUBLIC_MUSE_ENV picks its backend. Both come from the EAS environment
// (development / production) on expo.dev, for cloud builds AND `eas update`, so an update can never be bundled with
// the laptop's .env.local by accident. Mismatches stop the build or update here instead of shipping:
// Muse Dev never touches Production data, and the Beta only ever talks to Production.
// With no APP_VARIANT (Expo Go on the laptop) nothing changes: Expo Go ignores the identity, .env.local picks the data.
const VARIANTS = {
  development: { name: 'Muse Dev', bundleIdentifier: 'life.hellomuse.app.dev', scheme: 'muse-dev', env: 'staging' },
  beta: { name: 'Muse', bundleIdentifier: 'life.hellomuse.app', scheme: 'muse', env: 'production' },
};
const PRODUCTION_SUPABASE = 'ajjtlpwpvxirwsygnzlt';

function readingConfig(config, bundleIdentifier) {
  const plugins=(config.plugins??[]).filter(p=>(Array.isArray(p)?p[0]:p)!=='expo-widgets');
  return {...config, plugins:[...plugins,'./plugins/withReadingWidgetResources',['expo-widgets',{
    bundleIdentifier:`${bundleIdentifier}.reading`, groupIdentifier:`group.${bundleIdentifier}.reading`,
    enablePushNotifications:false, frequentUpdates:false,
    widgets:[{name:'MuseReadingWidget',displayName:'Muse Reading',description:'Your current book, progress and reading streak.',ios:{supportedFamilies:['systemSmall','systemLarge'],contentMarginsDisabled:true,initialLayout:'src/reading/views.tsx'},android:null}],
  }]],
  ios:{...config.ios,bundleIdentifier}};
}
module.exports = ({ config }) => {
  const variantName = process.env.APP_VARIANT;
  const env = process.env.EXPO_PUBLIC_MUSE_ENV ?? 'staging';
  const extra = { ...config.extra, museEnv: env, appVariant: variantName ?? 'expo-go' };
  if (!variantName) return readingConfig({ ...config, name: env === 'production' ? 'Muse' : 'Muse Staging', extra },env === 'production' ? VARIANTS.beta.bundleIdentifier : VARIANTS.development.bundleIdentifier);

  const variant = VARIANTS[variantName];
  if (!variant) throw new Error(`Unknown APP_VARIANT "${variantName}" (use development or beta).`);
  if (env !== variant.env) throw new Error(`${variant.name} uses ${variant.env} data, but EXPO_PUBLIC_MUSE_ENV is "${env}". Check the EAS environment.`);
  const productionUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').includes(PRODUCTION_SUPABASE);
  if (productionUrl !== (env === 'production')) throw new Error(`${variant.name}: EXPO_PUBLIC_SUPABASE_URL does not match ${env}. Check the EAS environment.`);

  return readingConfig({
    ...config,
    name: variant.name,
    scheme: variant.scheme,
    ios: { ...config.ios, bundleIdentifier: variant.bundleIdentifier },
    extra,
  },variant.bundleIdentifier);
};
