import type { Meta, StoryObj } from "@storybook/react";
import ThinkingOrb from "./thinking-orb";

const meta = {
  title: "Loading/Thinking Orb",
  component: ThinkingOrb,
  parameters: { layout: "centered" },
} satisfies Meta<typeof ThinkingOrb>;

export default meta;
export const Primary: StoryObj<typeof meta> = {};
