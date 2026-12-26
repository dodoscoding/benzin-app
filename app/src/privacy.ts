import { currentLanguage } from './i18n';

/** The pages under site/privacy, which GitHub Pages publishes. */
const POLICY = 'https://dodoscoding.github.io/benzin-app/privacy/';

/** The privacy policy in the app's language. */
export const privacyPolicyUrl = () => (currentLanguage() === 'en' ? `${POLICY}en/` : POLICY);
