import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { useVenueFilePreview } from "@/lib/venue-file";
import { FormLayout } from "@/components/ui/form-layout";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Document, DocumentType } from "@/types/document";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateDocumentDTO, UpdateDocumentDTO } from "@/types/document";

interface DocumentFormProps {
  document?: Document | null;
  proposalId: string;
  onSubmit: (data: CreateDocumentDTO) => Promise<void>;
  onUpdate: (data: UpdateDocumentDTO) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCancel: () => void;
}

type DocumentFormValues = {
  title: string;
  fileType: DocumentType;
  isSignedContract: boolean;
  file?: File | null;
};

export function DocumentForm({ document, proposalId, onSubmit, onUpdate, onDelete, onCancel }: DocumentFormProps) {
  const isEditing = !!document;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [preview, setPreview] = useState<string | null>(document?.imageUrl || null);
  const previewUrl = useVenueFilePreview(preview);

  const formSchema = z.object({
    title: z.string().min(1, "Título é obrigatório"),
    fileType: z.nativeEnum(DocumentType, {
      required_error: "Tipo de arquivo é obrigatório",
    }),
    file: z.any().optional(),
    isSignedContract: z.boolean(),
  });

  const form = useForm<DocumentFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: document?.title || '',
      fileType: document?.fileType || undefined,
      file: null,
      isSignedContract: !!document?.isSignedContract && !document.paymentId,
    },
  });

  React.useEffect(() => {
    form.reset({
      title: document?.title || '',
      fileType: document?.fileType || undefined,
      file: null,
      isSignedContract: !!document?.isSignedContract && !document.paymentId,
    });
    setPreview(document?.imageUrl || null);
  }, [document, form]);

  const handleDelete = async () => {
    if (!document) return;
    setIsDeleting(true);
    try {
      await onDelete(document.id);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (values: DocumentFormValues) => {
    setIsSubmitting(true);
    try {
      if (document) {
        await onUpdate({
          documentId: document.id,
          proposalId,
          title: values.title,
          fileType: values.fileType,
          file: values.file,
          isSignedContract: document.paymentId ? undefined : values.isSignedContract,
        });
      } else {
        await onSubmit({
          title: values.title,
          proposalId,
          fileType: values.fileType,
          file: values.file,
          isSignedContract: values.isSignedContract,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormLayout
      form={form}
      title={document ? 'Editar Documento' : 'Novo Documento'}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      isSubmitting={isSubmitting}
      isEditing={!!document}
      onDelete={handleDelete}
      entityName={document?.title || ""}
      entityType="documento"
      isDeleting={isDeleting}
    >
      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Título</FormLabel>
            <FormControl>
              <Input
                type="text"
                placeholder="Digite o título do documento"
                required
                className="mt-1"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="fileType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tipo de Arquivo</FormLabel>
            <Select onValueChange={field.onChange} defaultValue={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo de arquivo" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value={DocumentType.PDF}>PDF</SelectItem>
                <SelectItem value={DocumentType.IMAGE}>Imagem</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="file"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Arquivo</FormLabel>
            <FormControl>
              <Input
                type="file"
                accept={form.watch("fileType") === DocumentType.PDF ? "application/pdf" : "image/*"}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setPreview(file ? URL.createObjectURL(file) : document?.imageUrl || null);
                  field.onChange(file);
                  form.setValue("isSignedContract", !file && !!document?.isSignedContract && !document.paymentId);
                }}
                required={!isEditing}
              />
            </FormControl>
            {previewUrl && (
              <div className="mt-2">
                {form.watch("fileType") === DocumentType.IMAGE ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="max-h-40 rounded border shadow"
                    style={{ cursor: 'pointer' }}
                    onClick={() => window.open(previewUrl, "_blank", "noopener,noreferrer")}
                  />
                ) : (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    Visualizar PDF
                  </a>
                )}
              </div>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      {!document?.paymentId && <FormField
        control={form.control}
        name="isSignedContract"
        render={({ field }) => (
          <FormItem className="flex items-center gap-2 space-y-0">
            <FormControl>
              <Checkbox checked={field.value} onCheckedChange={checked => field.onChange(checked === true)} />
            </FormControl>
            <FormLabel>Contrato assinado</FormLabel>
          </FormItem>
        )}
      />}
    </FormLayout>
  );
} 
