import { PersonalAccess } from './PersonalAccess';
import { KeyAccess } from './KeyAccess';

export function AccessTests() {
  return (
    <>
      <PersonalAccess />
      <KeyAccess />
      <KeyAccess volvo />
    </>
  );
}
