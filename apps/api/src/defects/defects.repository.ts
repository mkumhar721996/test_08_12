import { CreateDefectInput, Defect, DefectComponent } from './defect.types';

export abstract class DefectsRepository {
  abstract create(input: CreateDefectInput): Promise<Defect>;
  abstract findById(id: string): Promise<Defect | null>;
  abstract listComponents(): Promise<DefectComponent[]>;
  abstract componentExists(id: string): Promise<boolean>;
}
