import type { Meta, StoryObj } from "@storybook/react";
import PlatformRotationDemo from "./platform-rotation";

const meta = {
  title: "Text/platform-rotation",
  component: PlatformRotationDemo,
  parameters: { layout: "centered" },
} satisfies Meta<typeof PlatformRotationDemo>;

export default meta;
export const Primary: StoryObj<typeof meta> = {};
