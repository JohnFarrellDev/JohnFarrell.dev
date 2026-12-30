import { EntryList } from '@/Components/EntryList/EntryList';
import { TitledPage } from '@/Components/Layout/TitledPage/TitledPage';
import { produceMetaData } from '@/Utilities/produceMetaData';

export const metadata = produceMetaData({
  title: 'Articles | John Farrell',
  description: 'Articles (mostly about software engineering) written by John Farrell',
});

export default function Articles() {
  return (
    <TitledPage title="Articles" titleClassName="mb-[32px] lg:mb-[40px]">
      {allArticles.map(({ year, articles }) => (
        <EntryList
          key={year}
          heading={year}
          entries={articles.map(({ title, description, URL, createdAt }) => ({
            title,
            description,
            URL,
            note: dayAndMonth.format(createdAt),
          }))}
        />
      ))}
    </TitledPage>
  );
}

const dayAndMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const allArticles = [
  {
    year: '2025',
    articles: [
      {
        URL: '/articles/excalidraw-svg-to-react',
        title: 'Converting Excalidraw SVGs to React Components',
        description: 'Saving myself time by spending way too long on this',
        createdAt: new Date('2025-06-11T14:00:00.000Z'),
        imageURL:
          'https://personal-website-sfdajkfsadvvujfdsfyeusjhvbsdfhfdshbfdserf.s3.eu-west-2.amazonaws.com/project-thumbnails/excalidraw-to-react-svg.png',
        imageAlt: '',
        tags: ['React', 'SVG'],
      },
    ],
  },
  {
    year: '2024',
    articles: [
      {
        URL: '/articles/optimizing-youtube',
        title: 'Optimizing YouTube',
        description: 'How I personalize my YouTube experience',
        createdAt: new Date('2024-06-19T19:35:38.114Z'),
        tags: ['Firefox', 'extensions', 'web'],
        imageURL:
          'https://personal-website-sfdajkfsadvvujfdsfyeusjhvbsdfhfdshbfdserf.s3.eu-west-2.amazonaws.com/article-thumbnails/optimizing-youtube.png',
        imageAlt: 'Santa writing code at his desktop computer',
      },
    ],
  },
  {
    year: '2022',
    articles: [
      {
        URL: '/articles/minesweeper',
        title: 'Visualisation Algorithms for Minesweeper',
        description:
          'Explore algorithms that strategically solve Minesweeper with every algorithm visualised in this article.',
        createdAt: new Date('2022-10-09T22:19:37.934Z'),
        tags: ['react', 'typescript', 'problem solving', 'algorithms'],
        imageURL:
          'https://personal-website-sfdajkfsadvvujfdsfyeusjhvbsdfhfdshbfdserf.s3.eu-west-2.amazonaws.com/article-thumbnails/article-card-minesweeper.jpeg',
        imageAlt: 'man hunched over a board trying to solve a puzzle game',
      },
      {
        URL: '/articles/react-project-structure',
        title: 'Preferred React Project Structure',
        description: 'A look at how I like to structure my React projects',
        createdAt: new Date('2022-08-01T14:15:28.433Z'),
        tags: ['react', 'typescript'],
        imageURL:
          'https://personal-website-sfdajkfsadvvujfdsfyeusjhvbsdfhfdshbfdserf.s3.eu-west-2.amazonaws.com/article-thumbnails/article-card-react.png',
        imageAlt: 'react logo',
      },
      {
        URL: '/articles/userscript-udemy-copy-out-quizzes',
        title: 'Extract Udemy Quizzes with a Custom Userscript',
        description: 'A look at how I created a UserScript to copy Quiz Questions and Answers from Udemy',
        createdAt: new Date('2022-05-27T11:16:06.761Z'),
        tags: ['javascript'],
        imageURL:
          'https://personal-website-sfdajkfsadvvujfdsfyeusjhvbsdfhfdshbfdserf.s3.eu-west-2.amazonaws.com/article-thumbnails/article-card-udemy.jpeg',
        imageAlt: 'Breaking free from technological prison',
      },
    ],
  },
];
