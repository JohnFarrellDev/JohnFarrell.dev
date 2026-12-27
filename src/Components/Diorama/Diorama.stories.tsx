import type { Meta, StoryObj } from '@storybook/react';

import { Diorama } from './Diorama';

export default {
  title: 'Diorama',
  component: Diorama,
  decorators: [
    (Story) => (
      <div className="hero-themed bg-primary-100 night:bg-night relative h-svh">
        <Story />
      </div>
    ),
  ],
} as Meta<typeof Diorama>;

export const Default: StoryObj<typeof Diorama> = {};
