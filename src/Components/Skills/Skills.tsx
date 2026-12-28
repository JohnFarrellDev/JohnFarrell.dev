import { Button } from '@/Components/Button/Button';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';

import { skills } from './Constants/skills';

export function Skills() {
  return (
    <PageWidthContainer as="section">
      <PageContentContainer className="py-8">
        <Title title="Tech Skills" as="h2" />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 mt-6">
          {skills.map(({ id, title, description, icon, link }) => {
            return (
              <article
                key={id}
                className="group hover:bg-primary-600 dark:bg-dark-raised dark:hover:bg-primary-800 rounded-xl bg-white p-4 duration-300"
              >
                <div className="flex flex-col justify-center">
                  <div className="group-hover:text-primary-200 m-auto mb-4 text-4xl duration-300">{icon}</div>
                  <h3 className="group-hover:text-primary-200 grow text-center text-2xl font-bold duration-300">
                    {title}
                  </h3>
                </div>

                <p className="group-hover:text-primary-200 text-center text-balance duration-300">{description}</p>
                {link && (
                  <a href={link.url} className="mx-auto block w-fit overflow-hidden rounded-lg uppercase no-underline">
                    <Button>{link.display}</Button>
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
