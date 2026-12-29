import { AboutBox, AccountBox, AskBox, ClubsBox, FriendsBoxes, HittingBoxes, NewsBoxes, RoundBoxes, SpreadBox } from './boxes';
import { Cookies } from './cookies';
import { HolesBox, MenuBox, PlanBox, ScoresBox, SettingsBox, ShotBox, TeesBox, TrackBox, ViewsBox, WindBox } from './hole-boxes';
import { Home } from './home';
import { Start } from './landing';
import { Library } from './library';
import { PhoneGuide } from './phone-guide';
import { Play } from './play';
import { Setup } from './setup';

/**
 * Every screen and pop-up in the app, all hidden until lib/ui/app.ts shows one.
 * They're made ahead of time and sent as they are, so nothing here costs the phone any JavaScript.
 * Each has to sit right under the body: the recordings of the first screen (lib/ui/replay.ts) leave out whatever isn't on their list there.
 */
export function AppScreens() {
  return (
    <>
      <Cookies />
      <Start />
      <PhoneGuide />
      <Home />
      <Library />
      <Setup />
      <Play />
      <MenuBox />
      <SettingsBox />
      <ShotBox />
      <TrackBox />
      <PlanBox />
      <WindBox />
      <ViewsBox />
      <ScoresBox />
      <TeesBox />
      <HolesBox />
      <ClubsBox />
      <FriendsBoxes />
      <AskBox />
      <HittingBoxes />
      <SpreadBox />
      <RoundBoxes />
      <AboutBox />
      <AccountBox />
      <NewsBoxes />
    </>
  );
}
