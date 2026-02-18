import { IsString, IsNotEmpty } from 'class-validator';

export class SubmitSolutionDto {
    @IsString()
    @IsNotEmpty()
    solution: string;
}
