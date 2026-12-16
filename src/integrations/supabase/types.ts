export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      asset_module_access: {
        Row: {
          access_level: Database["public"]["Enums"]["asset_access_level"]
          created_at: string
          granted_by: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_level?: Database["public"]["Enums"]["asset_access_level"]
          created_at?: string
          granted_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_level?: Database["public"]["Enums"]["asset_access_level"]
          created_at?: string
          granted_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      application_error_logs: {
        Row: {
          app_version: string | null
          browser: string | null
          fingerprint: string
          first_seen_at: string
          id: string
          last_seen_at: string
          message: string
          occurrence_count: number
          resolved_at: string | null
          resolved_by: string | null
          route: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          browser?: string | null
          fingerprint: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          message: string
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          browser?: string | null
          fingerprint?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          message?: string
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      feedbacks: {
        Row: {
          avaliador_id: string
          comentarios: string | null
          created_at: string | null
          eficacia_solucao: boolean | null
          id: string
          nota_satisfacao: number | null
          tempo_resposta: string | null
          ticket_id: string
        }
        Insert: {
          avaliador_id: string
          comentarios?: string | null
          created_at?: string | null
          eficacia_solucao?: boolean | null
          id?: string
          nota_satisfacao?: number | null
          tempo_resposta?: string | null
          ticket_id: string
        }
        Update: {
          avaliador_id?: string
          comentarios?: string | null
          created_at?: string | null
          eficacia_solucao?: boolean | null
          id?: string
          nota_satisfacao?: number | null
          tempo_resposta?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedbacks_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: true
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      interactions: {
        Row: {
          anexos: Json | null
          autor_id: string
          created_at: string | null
          id: string
          mensagem: string | null
          ticket_id: string
          tipo: Database["public"]["Enums"]["interaction_type"] | null
        }
        Insert: {
          anexos?: Json | null
          autor_id: string
          created_at?: string | null
          id?: string
          mensagem?: string | null
          ticket_id: string
          tipo?: Database["public"]["Enums"]["interaction_type"] | null
        }
        Update: {
          anexos?: Json | null
          autor_id?: string
          created_at?: string | null
          id?: string
          mensagem?: string | null
          ticket_id?: string
          tipo?: Database["public"]["Enums"]["interaction_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "interactions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string | null
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          token: string
          used: boolean | null
        }
        Insert: {
          created_at?: string | null
          email: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
          used?: boolean | null
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
          used?: boolean | null
        }
        Relationships: []
      }
      management_report_access: {
        Row: {
          created_at: string
          granted_by: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          lida: boolean | null
          mensagem: string
          ticket_id: string | null
          tipo: string
          titulo: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          lida?: boolean | null
          mensagem: string
          ticket_id?: string | null
          tipo: string
          titulo: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          lida?: boolean | null
          mensagem?: string
          ticket_id?: string | null
          tipo?: string
          titulo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      service_executors: {
        Row: {
          active: boolean
          area: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
          specialty: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          area: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          specialty: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          area?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          specialty?: string
          updated_at?: string
        }
        Relationships: []
      }
      orcamentos: {
        Row: {
          anexo_nome: string | null
          anexo_url: string | null
          aprovado_em: string | null
          aprovado_por: string | null
          codigo: string
          created_at: string
          criado_por: string
          descricao: string
          fornecedor: string | null
          id: string
          itens: Json
          motivo_decisao: string | null
          setor: string
          status: string
          ticket_id: string | null
          tipo: string
          titulo: string
          updated_at: string
          valor_total: number
        }
        Insert: {
          anexo_nome?: string | null
          anexo_url?: string | null
          aprovado_em?: string | null
          aprovado_por?: string | null
          codigo?: string
          created_at?: string
          criado_por?: string
          descricao: string
          fornecedor?: string | null
          id?: string
          itens?: Json
          motivo_decisao?: string | null
          setor: string
          status?: string
          ticket_id?: string | null
          tipo: string
          titulo: string
          updated_at?: string
          valor_total?: number
        }
        Update: {
          anexo_nome?: string | null
          anexo_url?: string | null
          aprovado_em?: string | null
          aprovado_por?: string | null
          codigo?: string
          created_at?: string
          criado_por?: string
          descricao?: string
          fornecedor?: string | null
          id?: string
          itens?: Json
          motivo_decisao?: string | null
          setor?: string
          status?: string
          ticket_id?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "orcamentos_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      orcamentos_historico: {
        Row: {
          acao: string
          created_at: string
          detalhes: Json
          id: string
          motivo: string | null
          orcamento_codigo: string
          orcamento_id: string
          ticket_id: string | null
          usuario_id: string | null
        }
        Insert: {
          acao: string
          created_at?: string
          detalhes?: Json
          id?: string
          motivo?: string | null
          orcamento_codigo: string
          orcamento_id: string
          ticket_id?: string | null
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string
          detalhes?: Json
          id?: string
          motivo?: string | null
          orcamento_codigo?: string
          orcamento_id?: string
          ticket_id?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orcamentos_historico_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_service_session_executors: {
        Row: {
          executor_id: string
          session_id: string
        }
        Insert: {
          executor_id: string
          session_id: string
        }
        Update: {
          executor_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_service_session_executors_executor_id_fkey"
            columns: ["executor_id"]
            isOneToOne: false
            referencedRelation: "service_executors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_service_session_executors_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ticket_service_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_service_sessions: {
        Row: {
          created_at: string
          finished_at: string | null
          finished_by: string | null
          id: string
          notes: string | null
          started_at: string
          started_by: string | null
          ticket_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          notes?: string | null
          started_at: string
          started_by?: string | null
          ticket_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          notes?: string | null
          started_at?: string
          started_by?: string | null
          ticket_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_service_sessions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          email: string
          foto_perfil: string | null
          funcao: string | null
          id: string
          nome: string
          num_anydesk: string | null
          setor: string | null
          telefone: string | null
          updated_at: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          email: string
          foto_perfil?: string | null
          funcao?: string | null
          id: string
          nome: string
          num_anydesk?: string | null
          setor?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          email?: string
          foto_perfil?: string | null
          funcao?: string | null
          id?: string
          nome?: string
          num_anydesk?: string | null
          setor?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      ticket_audit_history: {
        Row: {
          action: string
          changed_by_id: string | null
          changed_by_name: string
          changes: Json
          created_at: string
          id: string
          ticket_id: string
        }
        Insert: {
          action: string
          changed_by_id?: string | null
          changed_by_name: string
          changes?: Json
          created_at?: string
          id?: string
          ticket_id: string
        }
        Update: {
          action?: string
          changed_by_id?: string | null
          changed_by_name?: string
          changes?: Json
          created_at?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_audit_history_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_sectors: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          agente_id: string | null
          audit_actor_id: string | null
          anexos: Json | null
          asset_diagnosis: string | null
          asset_estimated_cost: number | null
          asset_final_cost: number | null
          asset_id: string | null
          asset_returned_at: string | null
          categoria: string | null
          closed_at: string | null
          created_at: string | null
          created_by_id: string | null
          destination_sector: string | null
          descricao: string
          hub_ticket_id: string | null
          id: string
          prioridade: Database["public"]["Enums"]["ticket_priority"] | null
          protocolo: string
          resolved_at: string | null
          service_finished_at: string | null
          service_started_at: string | null
          setor: string | null
          solicitante_id: string
          status: Database["public"]["Enums"]["ticket_status"] | null
          trello_board_id: string | null
          trello_card_id: string | null
          trello_card_url: string | null
          tipo: string | null
          titulo: string
          updated_at: string | null
        }
        Insert: {
          agente_id?: string | null
          audit_actor_id?: string | null
          anexos?: Json | null
          asset_diagnosis?: string | null
          asset_estimated_cost?: number | null
          asset_final_cost?: number | null
          asset_id?: string | null
          asset_returned_at?: string | null
          categoria?: string | null
          closed_at?: string | null
          created_at?: string | null
          created_by_id?: string | null
          destination_sector?: string | null
          descricao: string
          hub_ticket_id?: string | null
          id?: string
          prioridade?: Database["public"]["Enums"]["ticket_priority"] | null
          protocolo?: string
          resolved_at?: string | null
          service_finished_at?: string | null
          service_started_at?: string | null
          setor?: string | null
          solicitante_id: string
          status?: Database["public"]["Enums"]["ticket_status"] | null
          trello_board_id?: string | null
          trello_card_id?: string | null
          trello_card_url?: string | null
          tipo?: string | null
          titulo: string
          updated_at?: string | null
        }
        Update: {
          agente_id?: string | null
          audit_actor_id?: string | null
          anexos?: Json | null
          asset_diagnosis?: string | null
          asset_estimated_cost?: number | null
          asset_final_cost?: number | null
          asset_id?: string | null
          asset_returned_at?: string | null
          categoria?: string | null
          closed_at?: string | null
          created_at?: string | null
          created_by_id?: string | null
          destination_sector?: string | null
          descricao?: string
          hub_ticket_id?: string | null
          id?: string
          prioridade?: Database["public"]["Enums"]["ticket_priority"] | null
          protocolo?: string
          resolved_at?: string | null
          service_finished_at?: string | null
          service_started_at?: string | null
          setor?: string | null
          solicitante_id?: string
          status?: Database["public"]["Enums"]["ticket_status"] | null
          trello_board_id?: string | null
          trello_card_id?: string | null
          trello_card_url?: string | null
          tipo?: string | null
          titulo?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_ticket_type: {
        Args: { _ticket_tipo: string; _user_id: string }
        Returns: boolean
      }
      create_notification: {
        Args: {
          p_mensagem: string
          p_ticket_id?: string
          p_tipo: string
          p_titulo: string
          p_user_id: string
        }
        Returns: string
      }
      delete_orcamento: {
        Args: { _motivo: string; _orcamento_id: string }
        Returns: undefined
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_team_type: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_management_report_access: {
        Args: { _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "solicitante" | "agente_ti" | "admin" | "agente_manutencao"
      asset_access_level: "consulta" | "operador" | "gestor"
      asset_movement_status: "pendente" | "aprovada" | "concluida" | "cancelada"
      asset_movement_type:
        | "transferencia_responsavel"
        | "transferencia_setor"
        | "transferencia_local"
        | "emprestimo"
        | "devolucao"
        | "envio_manutencao"
        | "retorno_manutencao"
        | "baixa"
        | "descarte"
        | "extravio"
      asset_term_status: "pendente" | "aceito" | "cancelado"
      interaction_type: "texto" | "mudanca_status" | "anexo_extra"
      ticket_priority: "baixa" | "media" | "alta" | "critica"
      ticket_status:
        | "aberto"
        | "em_andamento"
        | "aguardando_resposta"
        | "resolvido"
        | "fechado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["solicitante", "agente_ti", "admin", "agente_manutencao"],
      asset_access_level: ["consulta", "operador", "gestor"],
      asset_movement_status: ["pendente", "aprovada", "concluida", "cancelada"],
      asset_movement_type: ["transferencia_responsavel", "transferencia_setor", "transferencia_local", "emprestimo", "devolucao", "envio_manutencao", "retorno_manutencao", "baixa", "descarte", "extravio"],
      asset_term_status: ["pendente", "aceito", "cancelado"],
      interaction_type: ["texto", "mudanca_status", "anexo_extra"],
      ticket_priority: ["baixa", "media", "alta", "critica"],
      ticket_status: [
        "aberto",
        "em_andamento",
        "aguardando_resposta",
        "resolvido",
        "fechado",
      ],
    },
  },
} as const
