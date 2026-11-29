import { MainMenu } from '@excalidraw/excalidraw';
import { PROJECT_LINKS } from '../lib/project-links.ts';

/** sraww's links, shown after the default items. Render it inside a MainMenu. */
export function ProjectMenuLinks() {
  return (
    <>
      <MainMenu.Separator />
      <MainMenu.Group className="project-menu-links" title="Sraww">
        {PROJECT_LINKS.map((link) => (
          <MainMenu.ItemLink key={link.href} href={link.href}>
            {link.label}
          </MainMenu.ItemLink>
        ))}
      </MainMenu.Group>
    </>
  );
}
