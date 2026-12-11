import { isAxiosError } from "axios";
import { FormEvent, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { VenuePhotoCard } from "@/components/venue-photo/VenuePhotoCard";
import { notifyError } from "@/lib/user-feedback";
import { venuePhotoService } from "@/services/venue-photo.service";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { useVenueStore } from "@/store/venueStore";
import { Permissions } from "@/types/permissions";
import { VenuePhoto, VenuePhotoUsages, VENUE_PHOTO_IN_USE_MESSAGE, venuePhotoFilesTooLarge } from "@/types/venue-photo";

function usagesFromError(error: unknown): VenuePhotoUsages | null {
    if (!isAxiosError(error)) return null;
    if (error.response?.status !== 409) return null;
    return (error.response.data?.data ?? null) as VenuePhotoUsages | null;
}

export default function VenuePhotos() {
    const { selectedVenue: venue } = useVenueStore();
    const { currentUserVenuePermission } = useUserVenuePermissionStore();
    const [photos, setPhotos] = useState<VenuePhoto[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const canEdit = currentUserVenuePermission?.permissions?.includes(Permissions.EDIT_VENUE_PHOTOS) ?? false;

    const load = async () => {
        if (!venue?.id) return;
        setLoading(true);
        setLoadFailed(false);
        try {
            const response = await venuePhotoService.list(venue.id);
            setPhotos(response.data);
        } catch (error) {
            setLoadFailed(true);
            notifyError(error, { fallback: "Não foi possível carregar as fotos. Tente novamente." });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void load();
    }, [venue?.id]);

    const onUpload = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!venue?.id) return;
        const input = event.currentTarget.elements.namedItem("files");
        const files = input instanceof HTMLInputElement && input.files ? Array.from(input.files) : [];
        const tooLarge = venuePhotoFilesTooLarge(files);
        if (tooLarge.length > 0) {
            notifyError(undefined, { title: "Arquivo grande demais", fallback: "Cada foto pode ter no máximo 5 MB." });
            return;
        }
        try {
            await venuePhotoService.upload(venue.id, files);
            event.currentTarget.reset();
            await load();
        } catch (error) {
            notifyError(error, { title: "Falha no envio", fallback: "Não foi possível enviar as fotos. Tente novamente." });
        }
    };

    const onDelete = async (photo: VenuePhoto) => {
        if (deletingId) return;
        setDeletingId(photo.id);
        try {
            await venuePhotoService.remove(photo.id);
            setPhotos((current) => current.filter((item) => item.id !== photo.id));
        } catch (error) {
            if (usagesFromError(error)) {
                notifyError(error, { title: "Foto em uso", fallback: VENUE_PHOTO_IN_USE_MESSAGE });
                return;
            }
            notifyError(error, { title: "Falha ao excluir", fallback: "A foto não foi excluída. Tente novamente." });
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <DashboardLayout title="Fotos" subtitle="Biblioteca de fotos deste espaco">
            {canEdit && (
                <form className="mb-6 flex flex-wrap items-center gap-3" onSubmit={onUpload}>
                    <Input name="files" type="file" accept="image/*" multiple required className="max-w-sm" />
                    <Button type="submit">Enviar fotos</Button>
                </form>
            )}
            {loadFailed && !loading && (
                <Button type="button" variant="outline" className="mb-4" onClick={() => void load()}>Tentar de novo</Button>
            )}
            {loading ? (
                <div role="status" aria-busy="true" className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <span className="sr-only">Carregando fotos...</span>
                    {Array.from({ length: 8 }, (_, index) => (
                        <Skeleton key={index} className="aspect-square motion-reduce:animate-none" />
                    ))}
                </div>
            ) : null}
            {!loading && photos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma foto neste espaco.</p> : null}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {photos.map((photo) => (
                    <VenuePhotoCard
                        key={photo.id}
                        photo={photo}
                        canEdit={canEdit}
                        deleting={deletingId === photo.id}
                        onDelete={(item) => void onDelete(item)}
                    />
                ))}
            </div>
        </DashboardLayout>
    );
}
