import { Injectable } from '@nestjs/common';
import { CreateDefectInput, Defect, DefectComponent } from './defect.types';
import { DefectsRepository } from './defects.repository';

@Injectable()
export class DefectsService {
  constructor(private readonly repo: DefectsRepository) {}

  create(input: CreateDefectInput): Promise<Defect> {
    return this.repo.create(input);
  }

  findById(id: string): Promise<Defect | null> {
    return this.repo.findById(id);
  }

  listComponents(): Promise<DefectComponent[]> {
    return this.repo.listComponents();
  }

  componentExists(id: string): Promise<boolean> {
    return this.repo.componentExists(id);
  }
}
