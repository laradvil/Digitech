import { z } from 'zod';

const BlobSchema = z.custom<Blob>(
  (value): value is Blob =>
    typeof Blob !== 'undefined' && value instanceof Blob,
  { error: 'Expected a Blob or File image source.' },
);

const EventSchema = z.custom<Event>(
  (value): value is Event =>
    typeof Event !== 'undefined' && value instanceof Event,
  { error: 'Expected a browser file input event.' },
);

export const ImageSourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('event'), event: EventSchema }).strict(),
  z.object({ kind: z.literal('file'), file: BlobSchema }).strict(),
  z
    .object({
      kind: z.literal('base64'),
      data: z.string().regex(/^data:image\/[\w.+-]+;base64,.+$/i),
    })
    .strict(),
  z
    .object({
      kind: z.literal('url'),
      url: z.url({ protocol: /^https?$/ }),
    })
    .strict(),
]);

export type ImageSource = Readonly<z.infer<typeof ImageSourceSchema>>;
