/** The four pages about the app. Plain links on purpose: each page is stored on the phone whole, so it opens with no signal. */
export function PageLinks() {
  return (
    <>
      <a href="help.html">Help</a> <a href="privacy.html">Privacy</a> <a href="privacy.html#choices">Your privacy choices</a> <a href="terms.html">Terms</a>
    </>
  );
}

/** Whose maps and heights these are. The course data’s license asks for it, so keep it on the first screen and in About. */
export const CREDITS = {
  shapes: 'OpenStreetMap contributors',
  rest: ', ODbL. Heights from the U.S. Geological Survey, Natural Resources Canada, Land Information New Zealand (CC BY 4.0) and Copernicus. Trees by Meta and the World Resources Institute, CC BY 4.0. Wind from the National Weather Service.',
};
