import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { GitProfileAvatar } from "@/components/repository/GitProfileCard";
import {
  useGithubAccountQuery,
  useSettingsQuery,
  useUpdateGithubProfileMutation,
  useUpdateSettingsMutation,
} from "@/hooks/queries";
import { openExternal } from "@/lib/app-update";
import { InvokeError } from "@/lib/invoke";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";

const AVATAR_SIZE = 256;

/** Crop to a square and shrink to a small data URL the settings row can keep. */
function toAvatarDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
        return;
      }
      const scale = Math.max(AVATAR_SIZE / image.width, AVATAR_SIZE / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (AVATAR_SIZE - width) / 2, (AVATAR_SIZE - height) / 2, width, height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    image.src = objectUrl;
  });
}

/**
 * One dialog for the user's profile: in-app photo, GitHub fields, and the link
 * to GitHub for the photo upload that the API does not allow.
 */
export function ProfileEditorDialog() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.profileEditorOpen);
  const setOpen = useUiStore((s) => s.setProfileEditorOpen);
  const setView = useUiStore((s) => s.setView);
  const showFeedback = useFeedbackStore((s) => s.show);

  const accountQuery = useGithubAccountQuery(open);
  const settingsQuery = useSettingsQuery();
  const updateProfile = useUpdateGithubProfileMutation();
  const updateSettings = useUpdateSettingsMutation();

  const account = accountQuery.data ?? null;
  const localAvatar = settingsQuery.data?.avatarDataUrl ?? null;

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !account) return;
    setName(account.name ?? "");
    setBio(account.bio ?? "");
    setCompany(account.company ?? "");
    setLocation(account.location ?? "");
    setWebsite(account.blog ?? "");
    setError(null);
  }, [open, account]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await toAvatarDataUrl(file);
    if (!dataUrl) {
      showFeedback("error", t("profile.saveFailed"), t("profile.resizeFailed"));
      return;
    }
    try {
      await updateSettings.mutateAsync({ avatarDataUrl: dataUrl });
      showFeedback("success", t("profile.saved"));
    } catch {
      showFeedback("error", t("profile.saveFailed"));
    }
  };

  const removePhoto = async () => {
    try {
      await updateSettings.mutateAsync({ avatarDataUrl: null });
    } catch {
      showFeedback("error", t("profile.saveFailed"));
    }
  };

  const saveProfile = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateProfile.mutateAsync({
        name: name.trim(),
        bio: bio.trim(),
        company: company.trim(),
        location: location.trim(),
        blog: website.trim(),
      });
      showFeedback("success", t("profile.saved"));
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("profile.saveFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={t("profile.title")}
      description={t("profile.subtitle")}
      className="max-w-lg"
      onClose={() => {
        if (!busy) setOpen(false);
      }}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
            {t("profile.close")}
          </Button>
          <Button loading={busy} disabled={!account} onClick={() => void saveProfile()}>
            {t("profile.save")}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <GitProfileAvatar
          name={name || account?.login}
          login={account?.login}
          avatarUrl={localAvatar ?? account?.avatarUrl}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
            {t("profile.photo")}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
            {t("profile.photoHint")}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                void pickPhoto(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
              {t("profile.choosePhoto")}
            </Button>
            {localAvatar ? (
              <Button size="sm" variant="secondary" onClick={() => void removePhoto()}>
                {t("profile.removePhoto")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void openExternal("https://github.com/settings/profile")}
            >
              {t("profile.githubPhoto")}
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
            {t("profile.localNote")}
          </p>
        </div>
      </div>

      {account ? (
        <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
            {t("profile.accountFields")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              label={t("profile.name")}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              label={t("profile.company")}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
            <Input
              label={t("profile.location")}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
            <Input
              label={t("profile.website")}
              value={website}
              placeholder="https://"
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>
          <Input
            label={t("profile.bio")}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />
          {error ? (
            <p className="text-[11px] text-[var(--color-danger)]" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]/50 px-3 py-2.5">
          <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            {t("profile.signInFirst")}
          </p>
          <Button
            size="sm"
            className="mt-2"
            onClick={() => {
              setOpen(false);
              setView("settings");
            }}
          >
            {t("profile.openSettings")}
          </Button>
        </div>
      )}
    </Dialog>
  );
}
