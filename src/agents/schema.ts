import {z} from 'zod';
export const analysisSchema=z.object({title:z.string().max(120),category:z.enum(['Laundry','Electrical','Plumbing','Internet','Furniture','Housekeeping','Mess','Infrastructure','Sanitation','Personal','Other']),priority:z.enum(['P1','P2','P3','P4']),language:z.string()});
