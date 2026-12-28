import type { Meta, StoryObj } from '@storybook/react';

import { Diorama } from './Diorama';

export default {
  title: 'Diorama',
  component: Diorama,
  decorators: [
    (Story) => (
      <div className="hero-colours bg-primary-100 dark:bg-dark relative h-svh">
        <Story />
      </div>
    ),
  ],
} as Meta<typeof Diorama>;

export const Default: StoryObj<typeof Diorama> = {};
