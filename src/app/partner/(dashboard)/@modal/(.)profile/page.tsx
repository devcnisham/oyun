import ProfilePage from '../../profile/page';
import SettingsPopup from '@/modules/partner/frontend/SettingsPopup';
import { requirePartner } from '@/modules/shared/backend/partner-auth';

// Following a link to Settings opens it over the current page. Opening the address directly shows the full page.
export default async function ProfilePopup() {
  await requirePartner();
  return (
    <SettingsPopup path="/partner/profile">
      <ProfilePage />
    </SettingsPopup>
  );
}
