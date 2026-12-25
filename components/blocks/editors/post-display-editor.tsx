"use client";

import { useRef } from "react";
import { EditableText } from "@/components/admin/editable-text";
import { ChoiceSetting, NumberSetting, PlateSetting, SettingsBar } from "@/components/admin/settings";
import { ignoreFailure } from "@/components/admin/use-changes";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { PostDisplayFrame, PostDisplayList } from "@/components/blocks/views/post-views";
import { TagChoice } from "@/components/news/tag-choice";

const SCOPES = { all: "All news", tags: "Only some tags" };

export function PostDisplayEditor({ id, data, references, onSaveData }: BlockEditorProps<"postDisplay">) {
  const { heading, description, tagIds, limit, plate } = data;
  const posts = references.posts[id] ?? [];
  /** The last tags somebody chose here. A look at "All news" must not cost them the choice. */
  const chosenTags = useRef(tagIds ?? []);
  const save = (patch: Partial<BlockData<"postDisplay">>) => onSaveData((current) => ({ ...current, ...patch }));

  function saveTags(change: (ids: string[]) => string[]) {
    chosenTags.current = change(chosenTags.current);
    return save({ tagIds: chosenTags.current });
  }

  return (
    <>
      <SettingsBar>
        <ChoiceSetting label="Shows" value={tagIds ? "tags" : "all"} choices={SCOPES} onSave={(scope) => save({ tagIds: scope === "all" ? null : chosenTags.current })} />
        <NumberSetting label="The newest" empty="all" min={1} max={200} value={limit} onSave={(next) => save({ limit: next })} />
        <PlateSetting value={plate} onSave={(next) => save({ plate: next })} />
        {tagIds && (
          <div className="basis-full">
            <TagChoice selected={tagIds} onChange={(change) => ignoreFailure(saveTags(change))} />
          </div>
        )}
      </SettingsBar>
      <PostDisplayFrame
        plate={plate}
        heading={<EditableText wraps value={heading ?? ""} onSave={(next) => save({ heading: next || null })} label="heading" allowEmpty placeholder="Heading (optional)" />}
        description={<EditableText multiline value={description ?? ""} onSave={(next) => save({ description: next || null })} label="introduction" allowEmpty placeholder="Introduction (optional)" />}
      >
        {posts.length > 0 ? (
          <PostDisplayList data={data} posts={posts} />
        ) : (
          <p className="text-muted">{tagIds?.length === 0 ? "Choose a tag above. Until then visitors don’t see this block." : "There are no such posts yet, so visitors don’t see this block."}</p>
        )}
      </PostDisplayFrame>
    </>
  );
}
