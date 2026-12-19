'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z, ZodError } from 'zod';
import { db } from '@/lib/db';
import { posts } from '@/db/schema';

const postSchema = z.object({
  title: z.string().min(1, 'El título es requerido').max(200, 'El título es muy largo'),
  description: z.string().min(1, 'La descripción es requerida').max(5000, 'La descripción es muy larga'),
  image: z.string().optional().refine(
    (val) => !val || val === '' || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/'),
    'Debe ser una URL válida o una ruta de imagen'
  ),
});

export async function createPost(formData: FormData) {
  if (process.env.NODE_ENV !== 'development') {
    return { success: false, error: 'La edición pública está desactivada.' };
  }
  try {
    // Extraer datos del FormData
    const imageValue = formData.get('image');
    const data = {
      title: formData.get('title'),
      description: formData.get('description'),
      image: imageValue && imageValue.toString().trim() !== '' ? imageValue : undefined,
    };

    // Validar datos con Zod
    const validatedData = postSchema.parse(data);

    // Insertar en la base de datos (image puede ser null/undefined)
    const [newPost] = await db.insert(posts).values({
      ...validatedData,
      image: validatedData.image || null,
    }).returning();

    // Revalidar la página de blog para mostrar el nuevo post
    revalidatePath('/blog');

    return { success: true, post: newPost };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        success: false,
        error: 'Datos inválidos',
        details: error.issues
      };
    }

    console.error('Error al crear post:', error);
    return { 
      success: false, 
      error: 'Error al crear el post. Por favor, intenta de nuevo.' 
    };
  }
}

// Alternativa: aceptar objeto directamente en lugar de FormData
export async function createPostFromObject(data: { title: string; description: string; image?: string }) {
  if (process.env.NODE_ENV !== 'development') {
    return { success: false, error: 'La edición pública está desactivada.' };
  }
  try {
    // Preparar datos - convertir string vacío a undefined
    const processedData = {
      ...data,
      image: data.image && data.image.trim() !== '' ? data.image : undefined,
    };

    // Validar datos con Zod
    const validatedData = postSchema.parse(processedData);

    // Insertar en la base de datos (image puede ser null/undefined)
    const [newPost] = await db.insert(posts).values({
      ...validatedData,
      image: validatedData.image || null,
    }).returning();

    // Revalidar la página de blog para mostrar el nuevo post
    revalidatePath('/blog');

    return { success: true, post: newPost };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        success: false,
        error: 'Datos inválidos',
        details: error.issues
      };
    }

    console.error('Error al crear post:', error);
    return { 
      success: false, 
      error: 'Error al crear el post. Por favor, intenta de nuevo.' 
    };
  }
}

// Función para obtener todos los posts
export async function getPosts() {
  try {
    const allPosts = await db.select().from(posts).orderBy(posts.createdAt);
    return allPosts.reverse(); // Más recientes primero
  } catch (error) {
    console.error('Error al obtener posts:', error);
    throw new Error('Archive unavailable');
  }
}

// Función para obtener un post por ID
export async function getPostById(id: number) {
  try {
    const [post] = await db.select().from(posts).where(eq(posts.id, id));
    return post || null;
  } catch (error) {
    console.error('Error al obtener post:', error);
    throw new Error('Entry unavailable');
  }
}

// Función para eliminar un post
export async function deletePost(id: number) {
  if (process.env.NODE_ENV !== 'development') {
    return { success: false, error: 'La edición pública está desactivada.' };
  }
  try {
    await db.delete(posts).where(eq(posts.id, id));
    revalidatePath('/blog');
    return { success: true };
  } catch (error) {
    console.error('Error al eliminar post:', error);
    return { success: false, error: 'Error al eliminar el post' };
  }
}

