import { api, isPublicRoute } from '@/lib/axios';
import { 
  CreatePersonDTO,
  UpdatePersonDTO,
  ListPersonParams,
  PersonListResponse,
  PersonByIdResponse,
  PersonUpdateResponse,
  PersonCreateResponse,
  PersonDeleteResponse,
  PersonCreateManyResponse
} from '@/types/person';

function personBase() {
  return isPublicRoute() ? '/person' : '/person/private';
}

export const personService = {
  createPerson: async (data: CreatePersonDTO) => {
    const response = await api.post<PersonCreateResponse>(`${personBase()}/create`, data);
    return response.data;
  },

  createManyPersons: async (data: CreatePersonDTO[]) => {
    const response = await api.post<PersonListResponse>(`${personBase()}/createMany`, data);
    return response.data;
  },

  getPersonById: async (personId: string, proposalId: string) => {
    const response = await api.put<PersonByIdResponse>(`${personBase()}/getById/${personId}`, { proposalId }, { params: { proposalId } });
    return response.data;
  },

  updatePerson: async (data: UpdatePersonDTO) => {
    const response = await api.put<PersonUpdateResponse>(`${personBase()}/update`, data);
    return response.data;
  },

  listPersons: async (params: ListPersonParams) => {
    const queryParams = new URLSearchParams();
    if (params.proposalId) queryParams.append('proposalId', params.proposalId);
    if (params.name) queryParams.append('name', params.name);
    if (params.type) queryParams.append('type', params.type);

    const response = await api.get<PersonListResponse>(`${personBase()}/list?${queryParams.toString()}`);
    return response.data;
  },

  deletePerson: async (personId: string, proposalId: string) => {
    const response = await api.delete<PersonDeleteResponse>(`${personBase()}/delete/${personId}`, { params: { proposalId } });
    return response.data;
  }
}; 
