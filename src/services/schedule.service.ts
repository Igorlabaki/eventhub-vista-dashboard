import { api, isPublicRoute } from "@/lib/axios";
import {
  Schedule,
  CreateScheduleDTO,
  UpdateScheduleDTO,
  ListScheduleParams,
  ScheduleByIdResponse,
  ScheduleListResponse,
  ScheduleCreateResponse,
  ScheduleDeleteResponse,
  ScheduleUpdateResponse,
} from "@/types/schedule";

function scheduleBase() {
  return isPublicRoute() ? "/schedule" : "/schedule/private";
}

export const scheduleService = {
  createSchedule: async (data: CreateScheduleDTO): Promise<ScheduleCreateResponse> => {
    const response = await api.post<ScheduleCreateResponse>(`${scheduleBase()}/create`, data);
    return response.data;
  },

  getScheduleById: async (scheduleId: string, proposalId: string): Promise<ScheduleByIdResponse> => {
    const response = await api.get<ScheduleByIdResponse>(`${scheduleBase()}/getById/${scheduleId}`, { params: { proposalId } });
    return response.data;
  },

  updateSchedule: async (scheduleId: string, proposalId: string, data: UpdateScheduleDTO): Promise<ScheduleUpdateResponse> => {
    const response = await api.put<ScheduleUpdateResponse>(`${scheduleBase()}/update`, {
      scheduleId,
      proposalId,
      data,
    });
    return response.data;
  },

  listSchedules: async (params: ListScheduleParams): Promise<ScheduleListResponse> => {
    const response = await api.get<ScheduleListResponse>(`${scheduleBase()}/list?proposalId=${params.proposalId}${params.name ? `&name=${params.name}` : ""}`);
    return response.data;
  },

  deleteSchedule: async (scheduleId: string, proposalId: string): Promise<ScheduleDeleteResponse> => {
    const response = await api.delete<ScheduleDeleteResponse>(`${scheduleBase()}/delete/${scheduleId}`, { params: { proposalId } });
    return response.data;
  },
};
