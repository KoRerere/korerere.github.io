import type { Meta, StoryObj } from "@storybook/react";
import PixelOrbit from "./pixel-orbit";

const meta = {
  title: "Loading/Pixel Orbit",
  component: PixelOrbit,
  parameters: { layout: "centered" },
} satisfies Meta<typeof PixelOrbit>;

export default meta;
export const Primary: StoryObj<typeof meta> = {};
export const Thinking: StoryObj<typeof meta> = { args: { state: "Thinking" } };
export const Searching: StoryObj<typeof meta> = { args: { state: "Searching" } };
export const Exploring: StoryObj<typeof meta> = { args: { state: "Exploring" } };
export const Deciding: StoryObj<typeof meta> = { args: { state: "Deciding" } };
export const Generating: StoryObj<typeof meta> = { args: { state: "Generating" } };
export const Extracting: StoryObj<typeof meta> = { args: { state: "Extracting" } };
export const Accelerating: StoryObj<typeof meta> = { args: { state: "Accelerating" } };
export const Defining: StoryObj<typeof meta> = { args: { state: "Defining" } };
