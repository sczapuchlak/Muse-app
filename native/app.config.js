// Extends app.json. MUSE_ENV picks which backend a build talks to: development (local Supabase),
// staging (default) or production. Only public values (URL + publishable key) ever reach the app.
module.exports = ({ config }) => {
  const env = process.env.EXPO_PUBLIC_MUSE_ENV ?? 'staging';
  const label = env === 'production' ? '' : env === 'staging' ? ' Staging' : ' Dev';
  return {
    ...config,
    name: `Muse${label}`,
    ios: { ...config.ios, bundleIdentifier: env === 'production' ? 'life.hellomuse.app' : `life.hellomuse.app.${env}` },
    extra: { ...config.extra, museEnv: env },
  };
};
