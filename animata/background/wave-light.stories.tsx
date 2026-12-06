import type { Meta, StoryObj } from "@storybook/react";
import WaveLight from "./wave-light";

const meta = {
  title: "Background/Wave Light",
  component: WaveLight,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof WaveLight>;

export default meta;
export const Primary: StoryObj<typeof meta> = {
  args: {
    palette: "colorful",
    interactive: true,
    keyboardShortcuts: true,
  },
};
