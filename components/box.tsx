import type { ReactNode } from 'react';

type Props = {
  /** `friends` makes friendsBox, friendsTitle, friendsBody and friendsClose, which the code in lib/ui looks for. */
  name: string;
  title?: string;
  /** A page of its own gets the big lettering. */
  big?: boolean;
  /** Where the keyboard starts. Without it, the first button. */
  focus?: boolean;
  /** Between the title and the body. */
  above?: ReactNode;
  /** The buttons under the body. */
  children: ReactNode;
};

/** A pop-up that lib/ui fills in: a title, an empty body and its buttons. */
export function Box({ name, title, big, focus = true, above, children }: Props) {
  return (
    <dialog id={`${name}Box`} aria-labelledby={`${name}Title`}>
      <h2 id={`${name}Title`} className={big ? 'bb-title' : 'bb-h2'} tabIndex={-1} autoFocus={focus}>{title}</h2>
      {above}
      <div id={`${name}Body`} />
      {children}
    </dialog>
  );
}
