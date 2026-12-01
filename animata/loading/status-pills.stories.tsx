import type { Meta, StoryObj } from "@storybook/react";
import StatusPills from "./status-pills";

const meta = {
  title: "Loading/Status Pills",
  component: StatusPills,
  parameters: { layout: "centered" },
} satisfies Meta<typeof StatusPills>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Primary: Story = {};
export const ThinkingA: Story = { args: { status: "Thinking", style: "A" } };
export const TranslatingA: Story = { args: { status: "Translating", style: "A" } };
export const SyncingA: Story = { args: { status: "Syncing", style: "A" } };
export const UploadingA: Story = { args: { status: "Uploading", style: "A" } };
export const ThinkingB: Story = { args: { status: "Thinking", style: "B" } };
export const TranslatingB: Story = { args: { status: "Translating", style: "B" } };
export const SyncingB: Story = { args: { status: "Syncing", style: "B" } };
export const UploadingB: Story = { args: { status: "Uploading", style: "B" } };
