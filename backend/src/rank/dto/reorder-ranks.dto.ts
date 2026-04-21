import { IsArray, ArrayMinSize, IsString } from 'class-validator';

export class ReorderRanksDto {
    /** All rank IDs in the desired order (same length as total ranks, each id once). */
    @IsArray()
    @ArrayMinSize(1)
    @IsString({ each: true })
    orderedIds: string[];
}
